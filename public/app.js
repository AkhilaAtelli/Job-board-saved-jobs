
const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const status = document.getElementById("status");
const savedCount = document.getElementById("saved-count");

// Display a message to the user.
function showStatus(message) {
  status.textContent = message;
}

// Create a job card.
function createJobCard(job, isSaved = false) {
  const li = document.createElement("li");
  li.className = "job-card";

  const info = document.createElement("div");
  info.className = "job-info";

  const title = document.createElement("div");
  title.className = "job-title";
  title.textContent = job.title;

  const details = document.createElement("div");
  details.className = "job-details";
  details.textContent =
    `${job.company} · ${job.location} · Rs ${job.stipend.toLocaleString("en-IN")}/month`;

  info.append(title, details);

  const button = document.createElement("button");

  if (isSaved) {
    button.className = "remove-btn";
    button.textContent = "Remove";
    button.addEventListener("click", () => removeJob(job.id));
  } else {
    button.className = "save-btn";
    button.textContent = "Save";
    button.addEventListener("click", () => saveJob(job.id));
  }

  li.append(info, button);

  return li;
}

// Get saved jobs from the server.
async function getSavedJobs() {
  const res = await fetch("/api/saved");

  if (!res.ok) {
    throw new Error("Unable to load saved jobs");
  }

  return res.json();
}

// Load and display available jobs.
async function showJobs(query = "") {
  try {
    const res = await fetch(
      `/api/jobs?q=${encodeURIComponent(query)}`
    );

    if (!res.ok) {
      throw new Error("Unable to load jobs");
    }

    const jobs = await res.json();
    const savedJobs = await getSavedJobs();

    const savedIds = new Set(
      savedJobs.map((job) => job.id)
    );

    list.replaceChildren();

    if (jobs.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-message";
      empty.textContent = "No jobs found. Try another search.";
      list.append(empty);
      return;
    }

    for (const job of jobs) {
      const card = createJobCard(job);

      if (savedIds.has(job.id)) {
        const button = card.querySelector("button");
        button.textContent = "Saved";
        button.className = "saved-btn";
        button.disabled = true;
      }

      list.append(card);
    }
  } catch (err) {
    showStatus(err.message);
  }
}

// Load and display saved jobs.
async function showSavedJobs() {
  try {
    const jobs = await getSavedJobs();

    savedList.replaceChildren();

    // Update the saved jobs count.
    savedCount.textContent = jobs.length;

    if (jobs.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-message";
      empty.textContent =
        "You haven't saved any jobs yet. Explore jobs and save your favourites!";
      savedList.append(empty);
      return;
    }

    for (const job of jobs) {
      savedList.append(createJobCard(job, true));
    }
  } catch (err) {
    showStatus(err.message);
  }
}

// Save a job.
async function saveJob(jobId) {
  try {
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ jobId })
    });

    const result = await res.json();

    if (!res.ok) {
      throw new Error(result.error || "Unable to save job");
    }

    showStatus("Job saved successfully!");

    await refreshLists();
  } catch (err) {
    showStatus(err.message);
  }
}

// Remove a saved job.
async function removeJob(jobId) {
  try {
    const res = await fetch(
      `/api/saved/${encodeURIComponent(jobId)}`,
      { method: "DELETE" }
    );

    const result = await res.json();

    if (!res.ok) {
      throw new Error(result.error || "Unable to remove job");
    }

    showStatus("Job removed successfully!");

    await refreshLists();
  } catch (err) {
    showStatus(err.message);
  }
}

// Refresh both job sections.
async function refreshLists() {
  await Promise.all([
    showJobs(search.value),
    showSavedJobs()
  ]);
}

// Search jobs as the user types.
search.addEventListener("input", () => {
  showJobs(search.value);
});

// Load both sections when the page opens.
refreshLists();
