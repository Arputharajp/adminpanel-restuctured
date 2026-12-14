export const handleError = (error, fallbackMessage = "Request failed. Please try again.") => {
    if (error?.response?.status === 401 && typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        if (currentPath !== "/login") {
            const currentToken = sessionStorage.getItem("token");
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");
            if (!currentToken || localStorage.getItem("token") === currentToken) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
            }
        }
    }

    const data = error?.response?.data;
    console.error("API Error:", data || error?.message);

    return {
        status: error?.response?.status || 500,
        success: false,
        message: data?.message || error?.message || fallbackMessage,
        ...(data && typeof data === "object" ? data : {}),
    };
};

export default handleError;
