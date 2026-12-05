import api, { safeApiRequest } from "./api";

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

const GetGeoStats = () =>
    safeApiRequest(() => api.get("/geo/stats"), "Unable to fetch geo stats. Please try again.");

const GetCountries = (params = {}) =>
    safeApiRequest(() => api.get("/geo/countries/list", { params }), "Unable to fetch countries. Please try again.");

const GetCountryById = (id) =>
    safeApiRequest(() => api.get(`/geo/countries/${id}`), "Unable to fetch country. Please try again.");

const CreateCountry = (data) =>
    safeApiRequest(() => api.post("/geo/countries/add", data), "Unable to create country. Please try again.");

const UpdateCountry = (id, data) =>
    safeApiRequest(() => api.put(`/geo/countries/update/${id}`, data), "Unable to update country. Please try again.");

const DeleteCountry = (id) =>
    safeApiRequest(() => api.delete(`/geo/countries/delete/${id}`), "Unable to delete country. Please try again.");

const GetStates = (params = {}) =>
    safeApiRequest(() => api.get("/geo/states/list", { params }), "Unable to fetch states. Please try again.");

const CreateState = (data) =>
    safeApiRequest(() => api.post("/geo/states/add", data), "Unable to create state. Please try again.");

const UpdateState = (id, data) =>
    safeApiRequest(() => api.put(`/geo/states/update/${id}`, data), "Unable to update state. Please try again.");

const DeleteState = (id) =>
    safeApiRequest(() => api.delete(`/geo/states/delete/${id}`), "Unable to delete state. Please try again.");

const GetCities = (params = {}) =>
    safeApiRequest(() => api.get("/geo/cities/list", { params }), "Unable to fetch cities. Please try again.");

const CreateCity = (data) =>
    safeApiRequest(() => api.post("/geo/cities/add", data), "Unable to create city. Please try again.");

const UpdateCity = (id, data) =>
    safeApiRequest(() => api.put(`/geo/cities/update/${id}`, data), "Unable to update city. Please try again.");

const DeleteCity = (id) =>
    safeApiRequest(() => api.delete(`/geo/cities/delete/${id}`), "Unable to delete city. Please try again.");

export const geoService = {
    getStats: async () => (await api.get("/geo/stats")).data,
    getCountries: async (params = {}) => (await api.get("/geo/countries/list", { params: cleanParams(params) })).data,
    getCountryById: async (id) => (await api.get(`/geo/countries/${id}`)).data,
    createCountry: async (data) => (await api.post("/geo/countries/add", data)).data,
    updateCountry: async (id, data) => (await api.put(`/geo/countries/update/${id}`, data)).data,
    deleteCountry: async (id) => (await api.delete(`/geo/countries/delete/${id}`)).data,
    getStates: async (params = {}) => (await api.get("/geo/states/list", { params: cleanParams(params) })).data,
    getStateById: async (id) => (await api.get(`/geo/states/${id}`)).data,
    createState: async (data) => (await api.post("/geo/states/add", data)).data,
    updateState: async (id, data) => (await api.put(`/geo/states/update/${id}`, data)).data,
    deleteState: async (id) => (await api.delete(`/geo/states/delete/${id}`)).data,
    getCities: async (params = {}) => (await api.get("/geo/cities/list", { params: cleanParams(params) })).data,
    getCityById: async (id) => (await api.get(`/geo/cities/${id}`)).data,
    createCity: async (data) => (await api.post("/geo/cities/add", data)).data,
    updateCity: async (id, data) => (await api.put(`/geo/cities/update/${id}`, data)).data,
    deleteCity: async (id) => (await api.delete(`/geo/cities/delete/${id}`)).data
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
