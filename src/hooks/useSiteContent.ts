import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useSiteContent<T extends Record<string, unknown>>(section: string, fallback: T): T {
  const [content, setContent] = useState<T>(fallback);
  useEffect(() => {
    let active = true;
    supabase.from("site_content").select("content").eq("section", section).maybeSingle().then(({ data }) => {
      if (active && data?.content && typeof data.content === "object" && !Array.isArray(data.content)) {
        setContent({ ...fallback, ...data.content } as T);
      }
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fallback is an inline object; including it would refetch every render
  }, [section]);
  return content;
}
