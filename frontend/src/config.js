// src/config.js
const applicationMode = "live";
let appName = "Herbs Green - Admin Panel";

const resolveApiUrl = () => {
  const envUrl = import.meta.env?.VITE_API_URL;
  if (envUrl && !envUrl.includes("localhost")) {
    return envUrl.endsWith("/") ? envUrl : `${envUrl}/`;
  }
  if (typeof window !== "undefined" && window.location) {
    // Vite dev/preview server proxies /api -> http://127.0.0.1:5000/api
    if (window.location.port === "5173") {
      return "/api/";
    }
    return `${window.location.protocol}//${window.location.hostname}:5000/api/`;
  }
  return "http://localhost:5000/api/";
};

const resolveImageBasePath = () => {
  if (typeof window !== "undefined" && window.location) {
    if (window.location.port === "5173") {
      return "/uploads";
    }
    return `${window.location.protocol}//${window.location.hostname}:5000/uploads`;
  }
  return "http://localhost:5000/uploads";
};

// local / network-aware
let apiUrl = resolveApiUrl();
let logo = "/images/logo.png";
let imageBasePath = resolveImageBasePath();

// server
/*
let apiUrl = "https://websitekadai.in/qmapi/api/";
let logo = "https://qmmanager.websitekadai.in/images/logo.png";
let imageBasePath = "https://websitekadai.in/qmapi/uploads";
*/

const pageSize = 10;
const appRole = "admin";

if (applicationMode === "development") {
  appName = "Herbs Green - Admin Panel";
  apiUrl = resolveApiUrl();
}

const config = {
  appName,
  apiUrl,
  pageSize,
  logo,
  imageBasePath,
  appRole,
};

export default config;
