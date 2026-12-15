# Food stories and map

Each restaurant has a featured dish index and a longitude/latitude pair in `levels.json`. The stories are keyed by menu name in `stories.json`. Keep the copies in both editions identical and restart both voice services after changing story text. These are short introductions to common versions of the foods. Ingredients and traditions vary by family and region.

## Selected background reading

- [Chicago soda fountains and the malted milkshake, Babson College](https://www.babson.edu/media/babson/site-assets/content-assets/academics/executive-education/babson-insight/strategy-and-innovation/strategic-planning-and-management-/walgreens-strategic-evolution.pdf#page=4)
- [Guyanese pepperpot, Explore Guyana, page 72](https://exploreguyana.org/wp-content/uploads/2026/11/Explore_Guyana_Magazine_2027_web_version_compressed.pdf#page=72)
- [Poutine, Tourisme Montréal](https://www.mtl.org/en/experience/poutine-101)
- [Doubles, Visit Trinidad](https://visittrinidad.tt/blog/street-food-favourites-how-to-make-trini-doubles/)
- [Jerk, Visit Jamaica](https://www.visitjamaica.com/discover-jamaica/cuisine/jamaican-food/)
- [Bajan cuisine, Visit Barbados](https://www.visitbarbados.org/local-cuisine)
- [Joumou soup, UNESCO](https://ich.unesco.org/en/USL/joumou-soup-01853)
- [Peruvian ceviche, UNESCO](https://ich.unesco.org/en/RL/practices-and-meanings-associated-with-the-preparation-and-consumption-of-ceviche-an-expression-of-peruvian-traditional-cuisine-01952)
- [Neapolitan pizza makers, UNESCO](https://ich.unesco.org/en/RL/art-of-neapolitan-pizzaiuolo-00722)
- [Valencian paella, Spain Tourism](https://www.spain.info/en/recipe/paella/)
- [Ceebu jën, UNESCO](https://ich.unesco.org/fr/RL/le-ceebu-jen-art-culinaire-du-senegal-01748)
- [Royal tteokbokki, Visit Korea](https://english.visitkorea.or.kr/svc/thingsToDo/foodTrip/special_view.do?vcontsId=180143)

## Artwork

The map uses [Natural Earth via world-atlas](https://github.com/topojson/world-atlas) at 1:110m in an equirectangular projection. The attribution is in `public/world-atlas-license.txt`. Some small islands are represented by their city pins at this scale. Use the scrolling itinerary to access close-together pins. Flags are from [flag-icons](https://github.com/lipis/flag-icons). Food illustrations use the same recipe shapes as the game.

## Checks

In the 2D folder, run `node check-stories.mjs` with both frontends running to exercise all 124 cards using a simulated voice. The separate `node check-tour.mjs` smoke test uses real narration and calls Deepgram for billable speech.
