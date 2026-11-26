/**
 * ============================================================================
 * WEBSITE FRONTEND SERVICE (frontend/src/services/websiteService.js)
 * ============================================================================
 */

import api from "./api";

export const websiteService = {
  /**
   * Fetch list of websites with metrics and filters
   */
  getWebsites: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append("search", params.search);
    if (params.status && params.status !== "all") query.append("status", params.status);
    if (params.updated_date) query.append("updated_date", params.updated_date);

    const queryString = query.toString();
    const url = queryString ? `/websites?${queryString}` : "/websites";
    const response = await api.get(url);
    return response.data;
  },

  /**
   * Fetch single website by ID
   */
  getWebsite: async (id) => {
    const response = await api.get(`/websites/${id}`);
    return response.data;
  },

  /**
   * Create new website
   */
  createWebsite: async (payload) => {
    const response = await api.post("/websites", payload);
    return response.data;
  },

  /**
   * Update existing website
   */
  updateWebsite: async (id, payload) => {
    const response = await api.put(`/websites/${id}`, payload);
    return response.data;
  },

  /**
   * Fetch content sections & key-value pairs for a website
   */
  getWebsiteContent: async (id) => {
    const response = await api.get(`/websites/${id}/content`);
    return response.data;
  },

  /**
   * Save / update a section and its key-values
   */
  saveWebsiteSection: async (id, payload) => {
    const response = await api.post(`/websites/${id}/content`, payload);
    return response.data;
  },

  /**
   * Update single content entry
   */
  updateContentEntry: async (id, configId, payload) => {
    const response = await api.put(`/websites/${id}/content/${configId}`, payload);
    return response.data;
  },

  /**
   * Upload website brand logo to Cloudflare R2
   */
  uploadLogo: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("location", "Logo");
    formData.append("compress", "true");

    const response = await api.post("/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data"
      }
    });
    return response.data;
  }
};

export default websiteService;
