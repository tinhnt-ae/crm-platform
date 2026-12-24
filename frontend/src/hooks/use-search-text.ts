import { useEffect, useState } from "react";

/** The text of a search box, and the search it becomes after a short pause in typing. */
export function useSearchText(setPage: (page: number) => void) {
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchText.trim();
      if (next === search) return;
      setSearch(next);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText, search, setPage]);

  return { searchText, setSearchText, search };
}
