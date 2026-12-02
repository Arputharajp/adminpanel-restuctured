import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const buildCountryResponse = (response) => {
    const payload = response.data || {};
    const pagination = payload.pagination || {};
    return {
        status: 200,
        message: payload.message || "Countries retrieved successfully",
        countries: payload.countries || payload.data || [],
        currentPage: payload.currentPage ?? pagination.page ?? 1,
        totalPages: payload.totalPages ?? pagination.totalPages ?? 1,
        totalItems: payload.totalItems ?? pagination.total ?? 0,
        itemsPerPage: payload.itemsPerPage ?? pagination.pageSize ?? config.pageSize,
    };
};

// Get all countries with pagination
const GetCountries = async (page = 1, limit = config.pageSize) => {
    try {
        const response = await axios.get(
            config.apiUrl + `geo/countries/list?page=${page}&pageSize=${limit}`,
            { headers: getAuthHeaders() }
        );

        if (response.status === 200) {
            return buildCountryResponse(response);
        }
    } catch (error) {
        console.error("GetCountries Error:", error.response?.data || error.message);

        return {
            status: error.response?.status || 500,
            message:
                error.response?.data?.message ||
                "Unable to fetch countries. Please try again.",
        };
    }
};

// Get countries by status with pagination
const GetCountriesByStatus = async (status, page = 1, limit = config.pageSize) => {
    try {
        const response = await axios.get(
            config.apiUrl +
                `geo/countries/list?status=${encodeURIComponent(status)}&page=${page}&pageSize=${limit}`,
            { headers: getAuthHeaders() }
        );

        if (response.status === 200) {
            return buildCountryResponse(response);
        }
    } catch (error) {
        console.error("GetCountriesByStatus Error:", error.response?.data || error.message);

        return {
            status: error.response?.status || 500,
            message:
                error.response?.data?.message ||
                "Unable to fetch countries by status. Please try again.",
        };
    }
};

// Search countries by name with pagination
const SearchCountries = async (name, page = 1, limit = config.pageSize) => {
    try {
        const response = await axios.get(
            config.apiUrl +
                `geo/countries/list?search=${encodeURIComponent(name)}&page=${page}&pageSize=${limit}`,
            { headers: getAuthHeaders() }
        );

        if (response.status === 200) {
            return buildCountryResponse(response);
        }
    } catch (error) {
        console.error("SearchCountries Error:", error.response?.data || error.message);

        return {
            status: error.response?.status || 500,
            message:
                error.response?.data?.message ||
                "Unable to search countries. Please try again.",
        };
    }
};

export { GetCountries, GetCountriesByStatus, SearchCountries };
