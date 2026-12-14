import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.country_id && params.country_id !== "all") cleaned.country_id = params.country_id;
    if (params.state_id && params.state_id !== "all") cleaned.state_id = params.state_id;
    if (params.page !== undefined) cleaned.page = params.page;
    if (params.pageSize !== undefined) cleaned.pageSize = params.pageSize;
    if (params.search) cleaned.search = params.search;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.all) cleaned.all = params.all;
    return cleaned;
};

const GetGeoStats = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}geo/stats`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetCountries = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}geo/countries/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetCountryById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}geo/countries/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateCountry = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}geo/countries/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateCountry = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}geo/countries/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteCountry = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}geo/countries/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetStates = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}geo/states/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetStateById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}geo/states/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateState = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}geo/states/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateState = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}geo/states/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteState = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}geo/states/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetCities = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}geo/cities/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetCityById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}geo/cities/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateCity = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}geo/cities/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateCity = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}geo/cities/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteCity = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}geo/cities/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const geoService = {
    getStats: GetGeoStats,
    getCountries: GetCountries,
    getCountryById: GetCountryById,
    createCountry: CreateCountry,
    updateCountry: UpdateCountry,
    deleteCountry: DeleteCountry,
    getStates: GetStates,
    getStateById: GetStateById,
    createState: CreateState,
    updateState: UpdateState,
    deleteState: DeleteState,
    getCities: GetCities,
    getCityById: GetCityById,
    createCity: CreateCity,
    updateCity: UpdateCity,
    deleteCity: DeleteCity,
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
    DeleteCity,
};

export default geoService;
