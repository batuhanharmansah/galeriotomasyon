import { useEffect, useState } from 'react';

/** Hızlı değişen bir değeri (arama kutusu) `delayMs` sonra yansıtır; gereksiz API isteklerini önler. */
export function useDebouncedValue<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(handle);
  }, [value, delayMs]);

  return debounced;
}
