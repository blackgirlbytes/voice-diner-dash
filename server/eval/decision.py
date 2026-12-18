"""Decision model adapters for the benchmark only. No expected answers are sent."""

import json
import os

import httpx
from waiter import ACTIONS


def questions(state):
    actions = {a: a.replace("_", " ") for a in ACTIONS}
    actions["stop"] = "No further action, impossible, unclear or negated"
    guests = {"g0": "No specific guest or next in line"}
    for row in [*state["line"], *state["tables"], state.get("escort") or {}]:
        if row.get("id"):
            guests[f"g{row['id']}"] = f"Guest {row['id']}: {row['looks']}"
    tables = {
        "t0": "No target or first free table",
        **{f"t{i}": f"Table {i}" for i in range(1, 5)},
    }
    result = {}
    for i in range(1, 4):
        for field, choices in [
            ("action", actions),
            ("table", tables),
            ("guest", guests),
        ]:
            if len(choices) > 1:
                result[f"{field}{i}"] = dict(
                    type="choice",
                    criteria=choices,
                    instructions=f"Use the diner rules. Choose the {field} for step {i} of the latest command in execution order. "
                    "Use stop and zero targets for missing steps. Resolve references from history.",
                )
    return result


def decode(answers):
    def choice(field):
        obj = answers[field]
        if isinstance(obj, str):
            return obj
        for key in ("choice", "value", "answer", "selected", "label"):
            if isinstance(obj.get(key), str):
                return obj[key]
        probs = obj.get("probabilities") or obj.get("probs")
        if not probs:
            raise ValueError("Unrecognized decision response")
        return max(probs, key=probs.get)

    out = []
    for i in range(1, 4):
        action = choice(f"action{i}")
        if action == "stop":
            break
        if action not in ACTIONS:
            raise ValueError("Unknown intent")
        guest = int(choice(f"guest{i}")[1:]) if f"guest{i}" in answers else 0
        out.append(dict(do=action, table=int(choice(f"table{i}")[1:]), guest=guest))
    return out


class Decision:
    def __init__(self, name, usage):
        self.usage = usage
        self.count_steps = name.endswith("-count")
        name = name.removesuffix("-count")
        self.model = name
        if name in ("jev", "jev-1.16"):
            self.model = "jev-1.14.0" if name == "jev" else "jev-1.16.0"
            self.url = "https://api.typesafe.ai/v1/systemone"
            token = os.getenv("TYPESAFE_API_KEY") or os.environ["JEV_API_KEY"]
        else:
            account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
            self.url = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/@cf/cloudflare/{name}"
            token = (
                os.getenv("CLOUDFLARE_API_TOKEN") or os.environ["CLOUDFLARE_AUTH_TOKEN"]
            )
        self.client = httpx.AsyncClient(
            headers={"Authorization": f"Bearer {token.strip()}"}, timeout=45
        )

    async def run_inference(self, context, system_instruction, response_schema):
        messages = context.get_messages()
        latest = json.loads(messages[-1]["content"])
        body = dict(
            model=self.model,
            state=dict(rules=system_instruction, history=messages[:-1], **latest),
            questions=questions(latest["state"]),
        )
        if self.count_steps:
            body["questions"]["count"] = {
                "type": "choice",
                "instructions": "How many distinct game actions did the player explicitly request in the latest utterance alone? Do not include implied follow-up tasks, history, or negated actions. Seating includes taking the order as one action.",
                "criteria": {
                    "n0": "No valid command",
                    "n1": "One command",
                    "n2": "Two commands",
                    "n3": "Three commands",
                },
            }
        res = await self.client.post(self.url, json=body)
        if res.is_error:
            print("Decision endpoint HTTP", res.status_code)
        res.raise_for_status()
        data = res.json()
        result = data.get("result", data)
        actions = decode(result["answers"])
        if self.count_steps:
            actions = actions[: int(result["answers"]["count"]["choice"][1:])]
        self.usage.update(
            model=self.model, usage=result.get("usage"), answers=result["answers"]
        )
        return json.dumps(dict(actions=actions, reply=""))
