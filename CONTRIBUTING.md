# Contributing to Go This Year

Thank you for helping. Fixes to prices, places, routes, translations and the look are all welcome.

## Ownership

Go This Year is created and owned by Augusta Bhardwaj. The code is open under the MIT licence in
`LICENSE`, so anyone may use it. The project itself, its name, the gothisyear.com domain and the
decision on what is merged stay with the owner.

By opening a pull request you agree that:

1. the work is your own, or you have the right to submit it;
2. you license your contribution to Augusta Bhardwaj under the MIT licence, and you also grant him
   a perpetual, worldwide, royalty free right to use, change, relicense and distribute it as part
   of this project;
3. your name stays in the git history as the author of your commits.

## How to send a change

1. Open an issue first for anything larger than a small fix, so we can agree on the shape.
2. Fork, make a branch, and keep the change focused on one thing.
3. Run `npm test` and `npm run build`. Both must pass.
4. For anything you can see, attach a screenshot at desktop and phone width.
5. Open the pull request. The owner reviews every one before it is merged.

## House rules

- No AI features, no accounts, no cookies, no ads, no server. The site must stay a folder of static files. Analytics go only through `src/ui/track.ts`.
- Every price assumption lives in `src/engine/model.ts` with its source written next to it.
- Illustrations follow `design/DESIGN.md`: flat fills from the atlas palette and a 2px ink line.
- Maps follow India's official borders (`data-raw/admin0-ind`, Natural Earth's India view).
- Plain words in the interface. No dashes as punctuation in copy.
