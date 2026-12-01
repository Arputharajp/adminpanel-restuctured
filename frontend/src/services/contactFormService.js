import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const GetContactForms = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "contact-forms", {
            params,
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("GetContactForms Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to fetch contact form submissions.",
        };
    }
};

const GetContactFormById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `contact-forms/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("GetContactFormById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to fetch contact form record.",
        };
    }
};

const CreateContactForm = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "contact-forms", data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("CreateContactForm Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to create contact form record.",
        };
    }
};

const UpdateContactForm = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `contact-forms/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("UpdateContactForm Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to update contact form record.",
        };
    }
};

const DeleteContactForm = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `contact-forms/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("DeleteContactForm Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to delete contact form record.",
        };
    }
};

const contactFormService = {
    getContactForms: GetContactForms,
    getContactFormById: GetContactFormById,
    createContactForm: CreateContactForm,
    updateContactForm: UpdateContactForm,
    deleteContactForm: DeleteContactForm,
};

export default contactFormService;
