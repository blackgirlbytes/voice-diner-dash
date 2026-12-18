"""A System One decision model (Jev or Clef) dressed as the Waiter's model.

It asks up to three ordered steps, each an action, a table and a guest, chosen
from options built from the live state. The expected answers are never sent.
Endpoint and request shape follow the System One API that Jev and Clef share.
"""
import json
import os

import httpx
from waiter import ACTIONS

JEV = {"jev": "jev-1.14.0", "jev-1.16": "jev-1.16.0"}
STEPS = 3


def questions(state):
    actions = {a: a.replace("_", " ") for a in ACTIONS}
    actions["none"] = "Nothing more to do: the request is finished, negated, impossible or unclear"
    tables = {"t0": "No table named, or the first free table"} | {f"t{n}": f"Table {n}" for n in range(1, 5)}
    guests = {"g0": "No particular guest, or the next in line"}
    for row in [*state.get("line", []), *state.get("tables", []), state.get("escort") or {}]:
        if row.get("id"):
            guests[f"g{row['id']}"] = f"Guest {row['id']}, {row['looks']}"
    asked = {}
    for step in range(1, STEPS + 1):
        for field, options in (("action", actions), ("table", tables), ("guest", guests)):
            asked[f"{field}{step}"] = {
                "type": "choice",
                "criteria": options,
                "instructions": f"Follow the diner rules. Pick the {field} for step {step} of the latest "
                                "request, in the order it should happen. After the last step, choose none.",
            }
    return asked


def pick(answer):
    if isinstance(answer, str):
        return answer
    if isinstance(answer.get("choice"), str):
        return answer["choice"]
    probs = answer.get("probabilities") or {}
    if not probs:
        raise ValueError(f"Unrecognized answer {answer}")
    return max(probs, key=probs.get)


def decode(answers):
    steps = []
    for step in range(1, STEPS + 1):
        do = pick(answers[f"action{step}"])
        if do == "none":
            break
        if do not in ACTIONS:
            raise ValueError(f"Unknown action {do}")
        steps.append({"do": do, "table": int(pick(answers[f"table{step}"])[1:]),
                      "guest": int(pick(answers[f"guest{step}"])[1:])})
    return steps


class Decision:
    def __init__(self, name):
        if name in JEV:
            self.model = JEV[name]
            self.url = "https://api.typesafe.ai/v1/systemone"
            token = os.getenv("TYPESAFE_API_KEY") or os.getenv("JEV_API_KEY")
            need = "TYPESAFE_API_KEY or JEV_API_KEY"
        else:
            self.model = name
            account = os.getenv("CLOUDFLARE_ACCOUNT_ID")
            self.url = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/@cf/cloudflare/{name}"
            token = account and os.getenv("CLOUDFLARE_API_TOKEN")
            need = "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN"
        if not token:
            raise SystemExit(f"{name} needs {need}")
        self.client = httpx.AsyncClient(headers={"Authorization": f"Bearer {token.strip()}"}, timeout=45)
        self.detail = {}

    async def run_inference(self, context, system_instruction, response_schema):
        messages = context.get_messages()
        latest = json.loads(messages[-1]["content"])
        body = {"model": self.model,
                "state": {"rules": system_instruction, "history": messages[:-1], **latest},
                "questions": questions(latest["state"])}
        res = await self.client.post(self.url, json=body)
        res.raise_for_status()
        data = res.json()
        answers = data.get("result", data)["answers"]
        actions = decode(answers)
        self.detail = {"confidence": {k: v.get("confidence") for k, v in answers.items()
                                      if isinstance(v, dict) and k.startswith("action")}}
        return json.dumps({"actions": actions, "reply": ""})
