import { useQuery } from "@tanstack/react-query";
import { get } from "./q";

// Static-ish reference data: cache for a day.
const opts = { staleTime: 24 * 60 * 60 * 1000, retry: 1 };
export const useCurrencies = () => useQuery({ queryKey: ["public-currencies"], queryFn: () => get("/public/currencies"), ...opts });
export const useCountries = () => useQuery({ queryKey: ["public-countries"], queryFn: () => get("/public/countries"), ...opts });
