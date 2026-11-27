// src/config.js
const applicationMode = "live";
let appName = "Herbs Green - Admin Panel";

// local
let apiUrl = "http://localhost:5000/api/";
let logo = "/images/logo.png";
let imageBasePath = "http://localhost:5000/uploads";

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
  apiUrl = "http://localhost:5000/api/";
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
