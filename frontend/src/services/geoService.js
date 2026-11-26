/**
 * ============================================================================
 * GEOGRAPHY API SERVICE (frontend/src/services/geoService.js)
 * ============================================================================
 * 
 * Client service interacting with /api/geo backend endpoints:
 *   - Countries: getCountries, getCountryById, createCountry, updateCountry, deleteCountry
 *   - States: getStates, getStateById, createState, updateState, deleteState
 *   - Cities: getCities, getCityById, createCity, updateCity, deleteCity
 *   - Stats: getStats, seedGeo
 * ============================================================================
 */

import api from "./api";

export const geoService = {
    // ------------------------------------------------------------------------
    // Overall Stats & Seeding
    // ------------------------------------------------------------------------
    getStats: async () => {
        const res = await api.get("/geo/stats");
        return res.data;
    },

    seedGeo: async () => {
        const res = await api.post("/geo/seed");
        return res.data;
    },

    // ------------------------------------------------------------------------
    // Countries
    // ------------------------------------------------------------------------
    getCountries: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = `/geo/countries${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await api.get(url);
        return res.data;
    },

    getCountryById: async (id) => {
        const res = await api.get(`/geo/countries/${id}`);
        return res.data;
    },

    createCountry: async (data) => {
        const res = await api.post("/geo/countries", data);
        return res.data;
    },

    updateCountry: async (id, data) => {
        const res = await api.put(`/geo/countries/${id}`, data);
        return res.data;
    },

    deleteCountry: async (id) => {
        const res = await api.delete(`/geo/countries/${id}`);
        return res.data;
    },

    // ------------------------------------------------------------------------
    // States
    // ------------------------------------------------------------------------
    getStates: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.country_id && params.country_id !== "all") query.append("country_id", params.country_id);
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = `/geo/states${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await api.get(url);
        return res.data;
    },

    getStateById: async (id) => {
        const res = await api.get(`/geo/states/${id}`);
        return res.data;
    },

    createState: async (data) => {
        const res = await api.post("/geo/states", data);
        return res.data;
    },

    updateState: async (id, data) => {
        const res = await api.put(`/geo/states/${id}`, data);
        return res.data;
    },

    deleteState: async (id) => {
        const res = await api.delete(`/geo/states/${id}`);
        return res.data;
    },

    // ------------------------------------------------------------------------
    // Cities
    // ------------------------------------------------------------------------
    getCities: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.country_id && params.country_id !== "all") query.append("country_id", params.country_id);
        if (params.state_id && params.state_id !== "all") query.append("state_id", params.state_id);
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = `/geo/cities${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await api.get(url);
        return res.data;
    },

    getCityById: async (id) => {
        const res = await api.get(`/geo/cities/${id}`);
        return res.data;
    },

    createCity: async (data) => {
        const res = await api.post("/geo/cities", data);
        return res.data;
    },

    updateCity: async (id, data) => {
        const res = await api.put(`/geo/cities/${id}`, data);
        return res.data;
    },

    deleteCity: async (id) => {
        const res = await api.delete(`/geo/cities/${id}`);
        return res.data;
    }
};

export default geoService;
