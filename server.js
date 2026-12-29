
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";

const PORT = Number(process.env.PORT ?? 3000);
const DEFAULT_SAVED_JOBS_FILE = new URL(
  "./saved-jobs.json",
  import.meta.url
);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(body));
}

async function loadSavedIds(file) {
  try {
    const raw = await readFile(file, "utf8");
    const ids = JSON.parse(raw);

    if (!Array.isArray(ids)) {
      throw new Error("Saved jobs data must be an array");
    }

    return ids;
  } catch (err) {
    if (err.code === "ENOENT") {
      await writeFile(file, "[]", "utf8");
      return [];
    }
    throw err;
  }
}

async function saveSavedIds(file, ids) {
  await writeFile(file, JSON.stringify(ids, null, 2), "utf8");
}

export function createApp({
  savedJobsFile = DEFAULT_SAVED_JOBS_FILE
} = {}) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(
          res,
          200,
          searchJobs(jobs, url.searchParams.get("q"))
        );
      }

      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await loadJobs();
        const ids = await loadSavedIds(savedJobsFile);
        const savedJobs = ids
          .map((id) => findJob(jobs, id))
          .filter(Boolean);

        return sendJson(res, 200, savedJobs);
      }

      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body = "";

        for await (const chunk of req) {
          body += chunk;

          if (body.length > 10000) {
            return sendJson(res, 413, {
              error: "Request body is too large"
            });
          }
        }

        let data;

        try {
          data = JSON.parse(body);
        } catch {
          return sendJson(res, 400, {
            error: "Invalid JSON body"
          });
        }

        if (
          !data ||
          typeof data.jobId !== "string" ||
          !data.jobId.trim()
        ) {
          return sendJson(res, 400, {
            error: "A valid jobId is required"
          });
        }

        const jobs = await loadJobs();
        const job = findJob(jobs, data.jobId);

        if (!job) {
          return sendJson(res, 404, {
            error: "Job not found"
          });
        }

        const ids = await loadSavedIds(savedJobsFile);

        if (!ids.includes(job.id)) {
          ids.push(job.id);
          await saveSavedIds(savedJobsFile, ids);
        }

        return sendJson(res, 200, {
          message: "Job saved successfully",
          job
        });
      }

      if (
        req.method === "DELETE" &&
        url.pathname.startsWith("/api/saved/")
      ) {
        const jobId = decodeURIComponent(
          url.pathname.slice("/api/saved/".length)
        );

        if (!jobId) {
          return sendJson(res, 400, {
            error: "Job ID is required"
          });
        }

        const ids = await loadSavedIds(savedJobsFile);
        const updatedIds = ids.filter((id) => id !== jobId);

        await saveSavedIds(savedJobsFile, updatedIds);

        return sendJson(res, 200, {
          message: "Job removed successfully"
        });
      }

      if (
        req.method === "GET" &&
        (url.pathname === "/" || url.pathname === "/app.js")
      ) {
        const file =
          url.pathname === "/" ? "index.html" : "app.js";

        const type = file.endsWith(".html")
          ? "text/html"
          : "text/javascript";

        const content = await readFile(
          new URL(`./public/${file}`, import.meta.url)
        );

        res.writeHead(200, {
          "content-type": `${type}; charset=utf-8`
        });

        return res.end(content);
      }

      return sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      return sendJson(res, 500, {
        error: "Something went wrong"
      });
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  createApp().listen(PORT, () => {
    console.log(`Job board on http://localhost:${PORT}`);
  });
}
