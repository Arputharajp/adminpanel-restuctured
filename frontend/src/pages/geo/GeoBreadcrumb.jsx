import React from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Globe, MapPin, Building2, X } from "lucide-react";

export default function GeoBreadcrumb({
  country = null,
  state = null,
  city = null,
  currentPage = "countries",
  onClearCity
}) {
  const navigate = useNavigate();

  return (
    <nav
      aria-label="Geography breadcrumb"
      className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
    >
      <button
        type="button"
        onClick={() => navigate("/geo-map")}
        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition ${
          currentPage === "countries" && !country
            ? "bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/50 dark:text-emerald-300"
            : "hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <Globe size={13} />
        <span>Countries</span>
      </button>

      {country && (
        <>
          <ChevronRight size={13} className="text-slate-400" />
          <button
            type="button"
            onClick={() => navigate(`/geo-map/states?country_id=${country.id}`)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition ${
              currentPage === "states" && !state
                ? "bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/50 dark:text-emerald-300"
                : "hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <span>{country.name}</span>
          </button>
        </>
      )}

      {(currentPage === "states" || currentPage === "cities") && (
        <>
          <ChevronRight size={13} className="text-slate-400" />
          <button
            type="button"
            onClick={() =>
              navigate(
                country
                  ? `/geo-map/states?country_id=${country.id}`
                  : "/geo-map/states"
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition ${
              currentPage === "states"
                ? "bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/50 dark:text-emerald-300"
                : "hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <MapPin size={13} />
            <span>{state ? state.name : "States"}</span>
          </button>
        </>
      )}

      {currentPage === "cities" && (
        <>
          <ChevronRight size={13} className="text-slate-400" />
          <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <Building2 size={13} />
            <span>{city ? city.name : "Cities"}</span>
            {city && typeof onClearCity === "function" && (
              <button
                type="button"
                onClick={onClearCity}
                title="Clear city filter"
                className="ml-1 rounded p-0.5 hover:bg-emerald-100 dark:hover:bg-emerald-900"
              >
                <X size={11} />
              </button>
            )}
          </span>
        </>
      )}
    </nav>
  );
}
