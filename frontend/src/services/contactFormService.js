import api, { safeApiRequest } from "./api";

const GetContactForms = (params = {}) =>
    safeApiRequest(() => api.get("/contacts/list", { params }), "Unable to fetch contact form submissions.");

const GetContactFormById = (id) =>
    safeApiRequest(() => api.get(`/contacts/${id}`), "Unable to fetch contact form record.");

const CreateContactForm = (data) =>
    safeApiRequest(() => api.post("/contacts/add", data), "Unable to create contact form record.");

const UpdateContactForm = (id, data) =>
    safeApiRequest(() => api.put(`/contacts/update/${id}`, data), "Unable to update contact form record.");

const DeleteContactForm = (id) =>
    safeApiRequest(() => api.delete(`/contacts/delete/${id}`), "Unable to delete contact form record.");

const contactFormService = {
    getContactForms: GetContactForms,
    getContactFormById: GetContactFormById,
    createContactForm: CreateContactForm,
    updateContactForm: UpdateContactForm,
    deleteContactForm: DeleteContactForm
};

export default contactFormService;
