# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

## What I built

I extended the starter Job Board application by adding a Saved Jobs feature.

Users can save internship opportunities, view their saved jobs in a separate section, and remove jobs whenever they want.

### Key additions

- Added Save and Remove functionality.
- Added a separate Saved Jobs section.
- Implemented `GET`, `POST`, and `DELETE` API endpoints for saved jobs.
- Prevented duplicate job entries.
- Stored saved job IDs in `saved-jobs.json` so they persist after server restarts.
- Added automated tests for the saved-jobs functionality using Node's built-in test runner.

### Design decision

Only job IDs are stored in `saved-jobs.json`. Job details are retrieved from the original `jobs.json` file to avoid duplicating data.

### AI assistance

AI tools were used for guidance and assistance with parts of the implementation and testing. The changes were reviewed and tested locally.