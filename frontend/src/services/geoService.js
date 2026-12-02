import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Overall Stats
const GetGeoStats = async () => {
    try {
        const response = await axios.get(config.apiUrl + "geo/stats", {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "Geo stats retrieved successfully",
            ...response.data
        };
    } catch (error) {
        console.error("GetGeoStats Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch geo stats. Please try again."
        };
    }
};

// Countries
const GetCountries = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "geo/countries/list", {
            params,
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "Countries retrieved successfully",
            ...response.data
        };
    } catch (error) {
        console.error("GetCountries Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch countries. Please try again."
        };
    }
};

const GetCountryById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `geo/countries/${id}`, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "Country retrieved successfully",
            ...response.data
        };
    } catch (error) {
        console.error("GetCountryById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch country. Please try again."
        };
    }
};

const CreateCountry = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "geo/countries/add", data, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "Country created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateCountry Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create country. Please try again."
        };
    }
};

const UpdateCountry = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `geo/countries/update/${id}`, data, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "Country updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateCountry Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update country. Please try again."
        };
    }
};

const DeleteCountry = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `geo/countries/delete/${id}`, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "Country deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteCountry Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete country. Please try again."
        };
    }
};

// States
const GetStates = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "geo/states/list", {
            params,
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "States retrieved successfully",
            ...response.data
        };
    } catch (error) {
        console.error("GetStates Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch states. Please try again."
        };
    }
};

const CreateState = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "geo/states/add", data, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "State created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateState Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create state. Please try again."
        };
    }
};

const UpdateState = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `geo/states/update/${id}`, data, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "State updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateState Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update state. Please try again."
        };
    }
};

const DeleteState = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `geo/states/delete/${id}`, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "State deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteState Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete state. Please try again."
        };
    }
};

// Cities
const GetCities = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "geo/cities/list", {
            params,
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "Cities retrieved successfully",
            ...response.data
        };
    } catch (error) {
        console.error("GetCities Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch cities. Please try again."
        };
    }
};

const CreateCity = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "geo/cities/add", data, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "City created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateCity Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create city. Please try again."
        };
    }
};

const UpdateCity = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `geo/cities/update/${id}`, data, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "City updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateCity Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update city. Please try again."
        };
    }
};

const DeleteCity = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `geo/cities/delete/${id}`, {
            headers: getAuthHeaders()
        });
        return {
            status: response.status,
            message: response.data.message || "City deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteCity Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete city. Please try again."
        };
    }
};

export const geoService = {
    getStats: async () => {
        const res = await axios.get(config.apiUrl + "geo/stats", { headers: getAuthHeaders() });
        return res.data;
    },
    seedGeo: async () => {
        const res = await axios.post(config.apiUrl + "geo/seed", {}, { headers: getAuthHeaders() });
        return res.data;
    },
    getCountries: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = config.apiUrl + `geo/countries/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getCountryById: async (id) => {
        const res = await axios.get(config.apiUrl + `geo/countries/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createCountry: async (data) => {
        const res = await axios.post(config.apiUrl + "geo/countries/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateCountry: async (id, data) => {
        const res = await axios.put(config.apiUrl + `geo/countries/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteCountry: async (id) => {
        const res = await axios.delete(config.apiUrl + `geo/countries/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    getStates: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.country_id && params.country_id !== "all") query.append("country_id", params.country_id);
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = config.apiUrl + `geo/states/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getStateById: async (id) => {
        const res = await axios.get(config.apiUrl + `geo/states/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createState: async (data) => {
        const res = await axios.post(config.apiUrl + "geo/states/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateState: async (id, data) => {
        const res = await axios.put(config.apiUrl + `geo/states/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteState: async (id) => {
        const res = await axios.delete(config.apiUrl + `geo/states/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    getCities: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.country_id && params.country_id !== "all") query.append("country_id", params.country_id);
        if (params.state_id && params.state_id !== "all") query.append("state_id", params.state_id);
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = config.apiUrl + `geo/cities/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getCityById: async (id) => {
        const res = await axios.get(config.apiUrl + `geo/cities/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createCity: async (data) => {
        const res = await axios.post(config.apiUrl + "geo/cities/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateCity: async (id, data) => {
        const res = await axios.put(config.apiUrl + `geo/cities/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteCity: async (id) => {
        const res = await axios.delete(config.apiUrl + `geo/cities/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    }
};

export {
    GetGeoStats,
    GetCountries,
    GetCountryById,
    CreateCountry,
    UpdateCountry,
    DeleteCountry,
    GetStates,
    CreateState,
    UpdateState,
    DeleteState,
    GetCities,
    CreateCity,
    UpdateCity,
    DeleteCity
};

export default geoService;
