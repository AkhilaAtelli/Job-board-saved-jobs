
import { test } from "node:test";
import assert from "node:assert/strict";
import { findJob, loadJobs, searchJobs } from "../lib/jobs.js";
import { createApp } from "../server.js";
import {
  mkdtemp,
  readFile,
  rm
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Start an isolated test server.
async function startTestServer(t) {
  const directory = await mkdtemp(
    join(tmpdir(), "job-board-test-")
  );

  const savedJobsFile = join(directory, "saved-jobs.json");
  const server = createApp({ savedJobsFile });

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    await rm(directory, {
      recursive: true,
      force: true
    });
  });

  return { baseUrl, savedJobsFile };
}

// Original starter tests.

test("loads the jobs file", async () => {
  const jobs = await loadJobs();

  assert.ok(jobs.length >= 8);
  assert.ok(jobs.every((j) => j.id && j.title));
});

test("search matches title, company and place, ignoring case", async () => {
  const jobs = await loadJobs();

  assert.deepEqual(searchJobs(jobs, "intern").length, jobs.length);
  assert.deepEqual(
    searchJobs(jobs, "REMOTE").map((j) => j.id),
    ["j1", "j3", "j6", "j8"]
  );
  assert.deepEqual(
    searchJobs(jobs, "kosha").map((j) => j.id),
    ["j4"]
  );
  assert.equal(searchJobs(jobs, "").length, jobs.length);
});

test("findJob returns null for an unknown id", async () => {
  const jobs = await loadJobs();

  assert.equal(findJob(jobs, "j2").company, "Kite Learning");
  assert.equal(findJob(jobs, "nope"), null);
});

// New saved-jobs API tests.

test("GET /api/saved initially returns an empty list", async (t) => {
  const { baseUrl } = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/saved`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

test("POST /api/saved saves a valid job", async (t) => {
  const { baseUrl, savedJobsFile } = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId: "j1" })
  });

  assert.equal(response.status, 200);

  const result = await response.json();
  assert.equal(result.job.id, "j1");

  const savedResponse = await fetch(`${baseUrl}/api/saved`);
  const savedJobs = await savedResponse.json();

  assert.deepEqual(savedJobs.map((job) => job.id), ["j1"]);

  // Verify that the saved ID is written to the JSON file.
  const storedIds = JSON.parse(
    await readFile(savedJobsFile, "utf8")
  );

  assert.deepEqual(storedIds, ["j1"]);
});

test("saving the same job twice keeps one copy", async (t) => {
  const { baseUrl, savedJobsFile } = await startTestServer(t);

  for (let i = 0; i < 2; i++) {
    const response = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j2" })
    });

    assert.equal(response.status, 200);
  }

  const ids = JSON.parse(
    await readFile(savedJobsFile, "utf8")
  );

  assert.deepEqual(ids, ["j2"]);
});

test("POST /api/saved rejects an unknown job ID", async (t) => {
  const { baseUrl } = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId: "unknown" })
  });

  assert.equal(response.status, 404);

  const result = await response.json();
  assert.equal(result.error, "Job not found");
});

test("DELETE /api/saved/:jobId removes a saved job", async (t) => {
  const { baseUrl } = await startTestServer(t);

  await fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId: "j3" })
  });

  const response = await fetch(`${baseUrl}/api/saved/j3`, {
    method: "DELETE"
  });

  assert.equal(response.status, 200);

  const savedResponse = await fetch(`${baseUrl}/api/saved`);
  assert.deepEqual(await savedResponse.json(), []);
});

test("POST /api/saved rejects an invalid request body", async (t) => {
  const { baseUrl } = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });

  assert.equal(response.status, 400);

  const result = await response.json();
  assert.equal(result.error, "A valid jobId is required");
});

test("saved jobs remain available after restarting the server", async (t) => {
  const { baseUrl, savedJobsFile } = await startTestServer(t);

  await fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId: "j1" })
  });

  const storedIds = JSON.parse(
    await readFile(savedJobsFile, "utf8")
  );

  assert.deepEqual(storedIds, ["j1"]);

  // Simulate a restart by creating another server
  // that uses the same saved-jobs file.
  const restartedServer = createApp({ savedJobsFile });

  await new Promise((resolve) => {
    restartedServer.listen(0, "127.0.0.1", resolve);
  });

  t.after(async () => {
    await new Promise((resolve, reject) => {
      restartedServer.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });

  const address = restartedServer.address();
  const restartedUrl = `http://127.0.0.1:${address.port}`;

  const response = await fetch(`${restartedUrl}/api/saved`);

  assert.equal(response.status, 200);
  assert.deepEqual(
    (await response.json()).map((job) => job.id),
    ["j1"]
  );
});
