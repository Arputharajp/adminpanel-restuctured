import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const GetContactForms = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}contacts/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetContactFormById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}contacts/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateContactForm = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}contacts/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateContactForm = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}contacts/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteContactForm = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}contacts/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const contactFormService = {
    getContactForms: GetContactForms,
    getContactFormById: GetContactFormById,
    createContactForm: CreateContactForm,
    updateContactForm: UpdateContactForm,
    deleteContactForm: DeleteContactForm,
};

export {
    GetContactForms,
    GetContactFormById,
    CreateContactForm,
    UpdateContactForm,
    DeleteContactForm,
};

export default contactFormService;
