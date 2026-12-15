// src/config.js
const applicationMode = "live";
var appName = "Herbs Green - Admin Panel";

//local / network-aware
var apiUrl = typeof window !== "undefined" && window.location
  ? (window.location.port === "5173" ? "/api/" : `${window.location.protocol}//${window.location.hostname}:5000/api/`)
  : "http://localhost:5000/api/";
var logo = "/images/logo.png";
var imageBasePath = typeof window !== "undefined" && window.location
  ? (window.location.port === "5173" ? "/uploads" : `${window.location.protocol}//${window.location.hostname}:5000/uploads`)
  : "http://localhost:5000/uploads";

//server
/*
var apiUrl = "https://websitekadai.in/qmapi/api/";
var logo = "https://qmmanager.websitekadai.in/images/logo.png";
var imageBasePath = "https://websitekadai.in/qmapi/uploads";
*/

var pageSize = 10;

var appRole = "admin";

if (applicationMode === "development") {
  appName = "Herbs Green - Admin Panel";
  //local
  apiUrl = "http://localhost:5000/api/";

  //server
  //apiUrl = "https://websitekadai.in/qmapi/api/";
}

export const JWT_HOST_API = apiUrl;

const config = {
  appName: appName,
  apiUrl: apiUrl,
  pageSize: pageSize,
  logo: logo,
  imageBasePath: imageBasePath,
  appRole: appRole,
};

export default config;
