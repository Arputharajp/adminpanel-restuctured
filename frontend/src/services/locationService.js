import api, { safeApiRequest } from "./api";

const GetLocations = (params = {}) =>
    safeApiRequest(() => api.get("/locations/list", { params }), "Unable to fetch locations.");

const CreateLocation = (data) =>
    safeApiRequest(() => api.post("/locations/add", data), "Unable to create location.");

const UpdateLocation = (id, data) =>
    safeApiRequest(() => api.put(`/locations/update/${id}`, data), "Unable to update location.");

const DeleteLocation = (id) =>
    safeApiRequest(() => api.delete(`/locations/delete/${id}`), "Unable to delete location.");

export const locationService = {
    list: GetLocations,
    create: CreateLocation,
    update: UpdateLocation,
    delete: DeleteLocation
};

export {
    GetLocations,
    CreateLocation,
    UpdateLocation,
    DeleteLocation
};

export default locationService;
