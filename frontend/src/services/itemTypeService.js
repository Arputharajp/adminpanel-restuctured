import api, { safeApiRequest } from "./api";

const GetItemTypes = (params = {}) =>
    safeApiRequest(() => api.get("/item-types/list", { params }), "Unable to fetch item types.");

const GetItemTypeById = (id) =>
    safeApiRequest(() => api.get(`/item-types/${id}`), "Unable to fetch item type.");

const CreateItemType = (data) =>
    safeApiRequest(() => api.post("/item-types/add", data), "Unable to create item type.");

const UpdateItemType = (id, data) =>
    safeApiRequest(() => api.put(`/item-types/update/${id}`, data), "Unable to update item type.");

const DeleteItemType = (id) =>
    safeApiRequest(() => api.delete(`/item-types/delete/${id}`), "Unable to delete item type.");

export const itemTypeService = {
    list: GetItemTypes,
    get: GetItemTypeById,
    create: CreateItemType,
    update: UpdateItemType,
    delete: DeleteItemType
};

export {
    GetItemTypes,
    GetItemTypeById,
    CreateItemType,
    UpdateItemType,
    DeleteItemType
};

export default itemTypeService;
