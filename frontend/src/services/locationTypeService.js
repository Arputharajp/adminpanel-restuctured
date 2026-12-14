import api, { safeApiRequest } from "./api";

const GetLocationTypes = (params = {}) =>
    safeApiRequest(() => api.get("/location-types/list", { params }), "Unable to fetch location types.");

const CreateLocationType = (data) =>
    safeApiRequest(() => api.post("/location-types/add", data), "Unable to create location type.");

const UpdateLocationType = (id, data) =>
    safeApiRequest(() => api.put(`/location-types/update/${id}`, data), "Unable to update location type.");

const DeleteLocationType = (id) =>
    safeApiRequest(() => api.delete(`/location-types/delete/${id}`), "Unable to delete location type.");

export const locationTypeService = {
    list: GetLocationTypes,
    create: CreateLocationType,
    update: UpdateLocationType,
    delete: DeleteLocationType
};

export {
    GetLocationTypes,
    CreateLocationType,
    UpdateLocationType,
    DeleteLocationType
};

export default locationTypeService;
