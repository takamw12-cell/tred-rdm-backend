import { queryOptions } from "@tanstack/react-query";

/** Mes vidéos et mes Fächer (api/videos/routes.ts) — même clé que la page /videos : une seule lecture. */
export interface CourseVideosResponse {
  videos: { id: string; subjectId: string | null; chapter: string; title: string; size: number; position: number; source: string }[];
  subjects: { id: string; name: string; color: string; semesterName: string | null }[];
}

export const courseVideosOptions = () =>
  queryOptions({
    queryKey: ["course-videos"],
    queryFn: async (): Promise<CourseVideosResponse> => {
      const res = await fetch("/api/videos", { credentials: "include" });
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    },
  });
