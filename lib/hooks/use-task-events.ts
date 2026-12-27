"use client";

import { useEffect, useState } from "react";
import { fetchTaskDetails } from "@/lib/api/task-details";
import { RunTimeTaskState } from "@/lib/state/task-runtime";

const POLL_INTERVAL_MS = 3000;

type UiStatus = "pending" | "running" | "completed" | "failed";

function mapTaskStatus(status: string): UiStatus {
  if (status === "queued" || status === "pending") return "pending";
  if (status === "processing" || status === "running") return "running";
  if (status === "completed") return "completed";
  return "failed";
}

export default function useTaskEvents(taskId: string | null) {
  const [state, setState] = useState<RunTimeTaskState | null>(null);

  useEffect(() => {
    if (!taskId) return;
    const id = taskId;
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Poll until the task finishes; the worker writes each step to the database.
    async function poll() {
      let finished = false;

      try {
        const data = await fetchTaskDetails(id);
        if (!mounted) return;

        const status = mapTaskStatus(data.status);
        finished = status === "completed" || status === "failed";

        setState({
          taskId: id,
          status,
          steps: data.steps.map((s) => ({
            step: s.step,
            status: mapTaskStatus(s.status),
            output: s.output ?? null,
          })),
        });
      } catch (err) {
        console.error(err);
      }

      if (mounted && !finished) timer = setTimeout(poll, POLL_INTERVAL_MS);
    }

    poll();

    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [taskId]);

  return state;
}
