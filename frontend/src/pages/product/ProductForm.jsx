/**
 * ============================================================================
 * PRODUCT / ITEM FORM (frontend/src/pages/ProductForm.jsx)
 * ============================================================================
 * 
 * Create and edit products with old-version rich image features:
 *   - Drag and drop image upload area
 *   - Interactive image cropping (aspect ratios 1:1, 4:5, Original)
 *   - Image zoom, rotation, and pan controls
 *   - Cloudflare R2 compressed upload (automated sharp processing)
 *   - Only the permanent Cloudflare R2 link is stored in MySQL `item.image`
 *   - Direct bucket URL input & link copying
 *   - Category selection with dynamic MySQL `category` table synchronization
 *   - Live pricing calculation breakdown (Base Price, Discount, Tax, Final Price)
 *   - Stock count & Active/Inactive status
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import axios from "axios";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import {
    ArrowLeft,
    ImagePlus,
    Plus,
    Trash2,
    Save,
    X,
    RotateCcw,
    Upload,
    Link2,
    ExternalLink,
    Copy,
    Check,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
    Package,
    Tag,
    Boxes,
    DollarSign,
    Crop
} from "lucide-react";

import itemService from "../../services/itemService";
import categoryService from "../../services/categoryService";
import { uploadToR2IfNeeded } from "../../services/productImageServices";
import { getDisplayFileName } from "../../helper";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-xs text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-green-600 focus:ring-2 focus:ring-green-100";

const labelClass = "mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-700";

const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return "₹" + num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// ----------------------------------------------------------------------------
// SECTION WRAPPER COMPONENT
// ----------------------------------------------------------------------------
function Section({ number, title, description, children }) {
    return (
        <section className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-gray-100 px-5 py-4 sm:px-6 bg-gray-50/50">
                <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-50 text-xs font-bold text-green-800 border border-green-200">
                        {number}
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                            {title}
                        </h2>
                        <p className="mt-0.5 text-xs text-gray-500">{description}</p>
                    </div>
                </div>
            </div>
            <div className="space-y-5 p-5 sm:p-6">{children}</div>
        </section>
    );
}

// ----------------------------------------------------------------------------
// DRAG AND DROP IMAGE ZONE COMPONENT
// ----------------------------------------------------------------------------
function ImageDropZone({
    title = "Drag and drop your product image here",
    subtitle = "or click to browse files",
    disabled = false,
    onFiles,
    onDirectUrl
}) {
    const [dragging, setDragging] = useState(false);

    const handleDrop = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setDragging(false);
        if (disabled) return;

        // 1. Check if files were dropped directly (from computer / file explorer)
        const droppedFiles = Array.from(event.dataTransfer.files || []);
        if (droppedFiles.length > 0) {
            onFiles(droppedFiles);
            return;
        }

        // 2. Check if an item in dataTransfer contains a file
        if (event.dataTransfer.items && event.dataTransfer.items.length > 0) {
            const itemFiles = [];
            for (let i = 0; i < event.dataTransfer.items.length; i++) {
                const it = event.dataTransfer.items[i];
                if (it.kind === "file") {
                    const f = it.getAsFile();
                    if (f) itemFiles.push(f);
                }
            }
            if (itemFiles.length > 0) {
                onFiles(itemFiles);
                return;
            }
        }

        // 3. Check if an image URL was dragged from a browser / webpage
        const uri =
            event.dataTransfer.getData("text/uri-list") ||
            event.dataTransfer.getData("URL") ||
            event.dataTransfer.getData("text/plain");

        if (uri && /^https?:\/\//i.test(uri.trim())) {
            axios
                .get(uri.trim(), { responseType: "blob" })
                .then((r) => r.data)
                .then((blob) => {
                    const clean = uri.trim().split("?")[0].split("#")[0];
                    const name = clean.split("/").filter(Boolean).pop() || "dragged-image.jpg";
                    const file = new File([blob], name, { type: blob.type || "image/jpeg" });
                    onFiles([file]);
                })
                .catch(() => {
                    if (typeof onDirectUrl === "function") {
                        onDirectUrl(uri.trim());
                    }
                });
        }
    };

    return (
        <div
            onDragOver={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!disabled) setDragging(true);
            }}
            onDragLeave={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(false);
            }}
            onDrop={handleDrop}
            className={`flex min-h-56 flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                dragging
                    ? "border-green-600 bg-green-50/70"
                    : "border-gray-300 hover:border-green-500 bg-gray-50/30"
            } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
        >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-700 border border-green-200 shadow-2xs">
                <Upload size={22} />
            </div>

            <p className="mt-3 text-xs font-semibold text-gray-800">{title}</p>
            <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>

            <label className="mt-3.5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-green-800 shadow-sm">
                <ImagePlus size={15} />
                <span>Select Image</span>
                <input
                    type="file"
                    accept="image/*"
                    disabled={disabled}
                    onChange={(event) => {
                        onFiles(Array.from(event.target.files || []));
                        event.target.value = "";
                    }}
                    className="hidden"
                />
            </label>

            <p className="mt-3 text-[11px] text-gray-400">
                Supports PNG, JPG, WebP · Max 5 MB · Automatically compressed on upload
            </p>
        </div>
    );
}

// ----------------------------------------------------------------------------
// CROP EDITOR MODAL COMPONENT (WITH PAN, ZOOM, ASPECT RATIO)
// ----------------------------------------------------------------------------
function CropEditor({ src, originalSrc, onClose, onSave }) {
    const [activeSrc, setActiveSrc] = useState(src);
    const [ratio, setRatio] = useState("1:1");
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [rotation, setRotation] = useState(0);
    const [frame, setFrame] = useState({ width: 280, height: 280 });
    const [dragging, setDragging] = useState(false);
    const [busy, setBusy] = useState(false);

    const dragStart = useRef(null);
    const frameRef = useRef(null);
    const imageRef = useRef(null);

    const PREVIEW_WIDTH = 260;
    const PREVIEW_HEIGHT = 280;

    const loadedImage = imageRef.current;
    const rotated = Math.abs(rotation % 180) === 90;
    const naturalWidth = loadedImage
        ? (rotated ? loadedImage.naturalHeight : loadedImage.naturalWidth)
        : PREVIEW_WIDTH;
    const naturalHeight = loadedImage
        ? (rotated ? loadedImage.naturalWidth : loadedImage.naturalHeight)
        : PREVIEW_HEIGHT;

    const originalRatio = naturalWidth && naturalHeight ? naturalWidth / naturalHeight : 1;
    const ratioValue = ratio === "1:1" ? 1 : ratio === "4:5" ? 4 / 5 : originalRatio;
    const cropWidth = Math.min(PREVIEW_WIDTH, PREVIEW_HEIGHT * ratioValue);
    const cropHeight = cropWidth / ratioValue;

    useEffect(() => {
        setFrame({ width: cropWidth, height: cropHeight });
    }, [ratio, cropWidth, cropHeight]);

    const handlePointerDown = (event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragStart.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
        setDragging(true);
    };

    const handlePointerMove = (event) => {
        if (!dragStart.current) return;
        setOffset({
            x: dragStart.current.ox + event.clientX - dragStart.current.x,
            y: dragStart.current.oy + event.clientY - dragStart.current.y
        });
    };

    const handlePointerUp = () => {
        dragStart.current = null;
        setDragging(false);
    };

    const saveCrop = async () => {
        const image = imageRef.current;
        if (busy) return;
        if (!image) {
            alert("The image is not ready yet. Please try again.");
            return;
        }

        setBusy(true);
        try {
            if (!image.complete || !image.naturalWidth || !image.naturalHeight) {
                await new Promise((resolve, reject) => {
                    const timeout = window.setTimeout(() => reject(new Error("Image loading timed out.")), 10000);
                    image.onload = () => { window.clearTimeout(timeout); resolve(); };
                    image.onerror = () => { window.clearTimeout(timeout); reject(new Error("Image could not be loaded.")); };
                });
            }

            const rotatedCanvas = document.createElement("canvas");
            const quarterTurn = Math.abs(rotation % 180) === 90;
            const sourceWidth = quarterTurn ? image.naturalHeight : image.naturalWidth;
            const sourceHeight = quarterTurn ? image.naturalWidth : image.naturalHeight;
            rotatedCanvas.width = sourceWidth;
            rotatedCanvas.height = sourceHeight;

            const rotatedContext = rotatedCanvas.getContext("2d");
            if (!rotatedContext) throw new Error("Could not rotate image canvas.");

            rotatedContext.translate(sourceWidth / 2, sourceHeight / 2);
            rotatedContext.rotate((rotation * Math.PI) / 180);
            rotatedContext.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

            // If untouched original ratio
            if (ratio === "Original" && zoom === 1 && offset.x === 0 && offset.y === 0 && rotation === 0) {
                onSave(activeSrc);
                return;
            }

            const boxWidth = frame.width;
            const boxHeight = frame.height;
            const scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight) * zoom;
            const renderedW = sourceWidth * scale;
            const renderedH = sourceHeight * scale;
            const left = (boxWidth - renderedW) / 2 + offset.x;
            const top = (boxHeight - renderedH) / 2 + offset.y;

            const requestedWidth = boxWidth / scale;
            const requestedHeight = boxHeight / scale;
            const sx = Math.min(sourceWidth - 1, Math.max(0, -left / scale));
            const sy = Math.min(sourceHeight - 1, Math.max(0, -top / scale));
            const sw = Math.max(1, Math.min(sourceWidth - sx, requestedWidth));
            const sh = Math.max(1, Math.min(sourceHeight - sy, requestedHeight));

            const canvas = document.createElement("canvas");
            const outputWidth = 1200;
            const outputHeight = Math.max(1, Math.round(outputWidth / ratioValue));
            canvas.width = outputWidth;
            canvas.height = outputHeight;

            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("Could not create crop canvas.");

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(rotatedCanvas, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

            const croppedDataUrl = canvas.toDataURL("image/jpeg", 0.92);
            if (!croppedDataUrl || croppedDataUrl === "data:,") {
                throw new Error("Could not export the cropped image.");
            }

            onSave(croppedDataUrl);
        } catch (error) {
            console.error("Unable to crop image:", error);
            alert(`Unable to crop image: ${error?.message || "Please try again."}`);
        } finally {
            setBusy(false);
        }
    };

    const image = imageRef.current;
    const previewNaturalWidth = image ? (Math.abs(rotation % 180) === 90 ? image.naturalHeight : image.naturalWidth) : frame.width;
    const previewNaturalHeight = image ? (Math.abs(rotation % 180) === 90 ? image.naturalWidth : image.naturalHeight) : frame.height;
    const baseScale = image && previewNaturalWidth && previewNaturalHeight
        ? Math.max(frame.width / previewNaturalWidth, frame.height / previewNaturalHeight)
        : 1;
    const renderedWidth = naturalWidth * baseScale * zoom;
    const renderedHeight = naturalHeight * baseScale * zoom;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn">
            <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl border border-gray-200">
                <div className="mb-4 flex items-start justify-between gap-4 border-b border-gray-100 pb-3">
                    <div>
                        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Crop &amp; Adjust Image</h2>
                        <p className="mt-0.5 text-xs text-gray-500">
                            Select an aspect ratio, use the slider to zoom, and drag the image inside the frame.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1 text-gray-400 hover:text-gray-700 transition"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Crop Canvas Display Box */}
                <div className="mb-4 flex justify-center">
                    <div className="flex h-[300px] w-[280px] items-center justify-center rounded-xl border border-gray-200 bg-gray-100 p-2 shadow-inner">
                        <div
                            ref={frameRef}
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerUp}
                            className={`relative overflow-hidden bg-white rounded-lg shadow-sm ${
                                dragging ? "cursor-grabbing" : "cursor-grab"
                            }`}
                            style={{
                                width: `${cropWidth}px`,
                                height: `${cropHeight}px`,
                                maxWidth: `${PREVIEW_WIDTH}px`,
                                maxHeight: `${PREVIEW_HEIGHT}px`,
                                touchAction: "none"
                            }}
                        >
                            <img
                                ref={imageRef}
                                src={activeSrc}
                                alt="Crop preview"
                                draggable="false"
                                onLoad={(event) => {
                                    const loaded = event.currentTarget;
                                    const ratioNow = ratio === "Original" && loaded.naturalWidth && loaded.naturalHeight ? loaded.naturalWidth / loaded.naturalHeight : ratioValue;
                                    const widthNow = Math.min(PREVIEW_WIDTH, PREVIEW_HEIGHT * ratioNow);
                                    setFrame({ width: widthNow, height: widthNow / ratioNow });
                                }}
                                className="pointer-events-none absolute max-w-none select-none"
                                style={{
                                    width: `${renderedWidth}px`,
                                    height: `${renderedHeight}px`,
                                    left: `calc(50% - ${renderedWidth / 2}px + ${offset.x}px)`,
                                    top: `calc(50% - ${renderedHeight / 2}px + ${offset.y}px)`,
                                    transform: `rotate(${rotation}deg)`
                                }}
                            />
                        </div>
                    </div>
                </div>

                {/* Ratio Controls */}
                <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider mr-1">Ratio:</span>
                    <button
                        type="button"
                        onClick={() => { setRatio("1:1"); setOffset({ x: 0, y: 0 }); }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            ratio === "1:1"
                                ? "border-green-600 bg-green-600 text-white"
                                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                    >
                        1:1 Square
                    </button>
                    <button
                        type="button"
                        onClick={() => { setRatio("4:5"); setOffset({ x: 0, y: 0 }); }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            ratio === "4:5"
                                ? "border-green-600 bg-green-600 text-white"
                                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                    >
                        4:5 Portrait
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveSrc(originalSrc || src);
                            setRatio("Original");
                            setZoom(1);
                            setOffset({ x: 0, y: 0 });
                            setRotation(0);
                        }}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        title="Reset to uploaded original aspect ratio"
                    >
                        <RotateCcw size={12} />
                        <span>Original</span>
                    </button>
                </div>

                {/* Zoom Slider */}
                <div className="space-y-1 mb-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                        <label htmlFor="crop-zoom">Zoom Level</label>
                        <span className="font-mono">{zoom.toFixed(1)}x</span>
                    </div>
                    <input
                        id="crop-zoom"
                        type="range"
                        min="1"
                        max="3"
                        step="0.1"
                        value={zoom}
                        onChange={(event) => setZoom(Number(event.target.value))}
                        className="w-full accent-green-600 cursor-pointer"
                    />
                </div>

                {/* Modal Footer Buttons */}
                <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={saveCrop}
                        className="rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 transition flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
                    >
                        {busy ? <RefreshCw size={13} className="animate-spin" /> : <Crop size={14} />}
                        <span>{busy ? "Applying Crop..." : "Apply Crop"}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

// ============================================================================
// MAIN PRODUCT FORM VIEW
// ============================================================================
export default function ProductForm() {
    const navigate = useNavigate();
    const location = useLocation();
    const params = useParams();

    // Check if editing an existing product (supports state, query params ?id=, and route /:id)
    const editItem = location.state?.item || location.state?.product || null;
    const queryId = new URLSearchParams(location.search).get("id") || new URLSearchParams(location.search).get("edit");
    const editId = params.id || editItem?.id || queryId;
    const isEdit = Boolean(editId);

    // Form fields initialized immediately with editItem if present
    const [formData, setFormData] = useState(() => ({
        name: editItem?.name || "",
        category_id: editItem?.category_id != null ? String(editItem.category_id) : "",
        description: editItem?.description || "",
        price: editItem?.price != null ? String(editItem.price) : "",
        discountPercentage: editItem?.discountPercentage != null ? String(editItem.discountPercentage) : "0",
        taxPercentage: editItem?.taxPercentage != null ? String(editItem.taxPercentage) : "0",
        stockCount: editItem?.stockCount != null ? String(editItem.stockCount) : "0",
        status: editItem?.status || "active"
    }));

    // Main Image State
    const [mainImage, setMainImage] = useState(() => {
        if (editItem?.image) {
            const cleanUrl = String(editItem.image).split("?")[0].split("#")[0];
            const extractedName = cleanUrl.split("/").filter(Boolean).pop() || "product-image.jpg";
            return {
                isExistingUrl: true,
                file: { name: decodeURIComponent(extractedName) },
                preview: editItem.image,
                originalPreview: editItem.image,
                dataUrl: undefined
            };
        }
        return null;
    });

    const [mainBucketUrlInput, setMainBucketUrlInput] = useState("");
    const [compressImage, setCompressImage] = useState(true);
    const [cropTarget, setCropTarget] = useState(null);
    const [copiedLink, setCopiedLink] = useState(false);
    const [imageError, setImageError] = useState("");
    const [replaceDragging, setReplaceDragging] = useState(false);

    // Categories
    const [categories, setCategories] = useState([]);
    const [categoriesLoading, setCategoriesLoading] = useState(true);

    // Quick Add Category Modal inside form
    const [showQuickCategoryModal, setShowQuickCategoryModal] = useState(false);
    const [quickCategoryName, setQuickCategoryName] = useState("");
    const [quickCategoryDesc, setQuickCategoryDesc] = useState("");
    const [quickCategoryLoading, setQuickCategoryLoading] = useState(false);

    // Alerts & saving status
    const [isSaving, setIsSaving] = useState(false);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");

    // Load active categories from MySQL
    const loadCategories = async () => {
        setCategoriesLoading(true);
        try {
            const res = await categoryService.list({ all: "true" });
            if (res.success) {
                setCategories(res.data || []);
            }
        } catch (err) {
            console.error("Failed to load categories:", err);
        } finally {
            setCategoriesLoading(false);
        }
    };

    useEffect(() => {
        loadCategories();
    }, []);

    // Load or synchronize item data in edit mode
    useEffect(() => {
        if (editItem) {
            setFormData({
                name: editItem.name || "",
                category_id: editItem.category_id != null ? String(editItem.category_id) : "",
                description: editItem.description || "",
                price: editItem.price != null ? String(editItem.price) : "",
                discountPercentage: editItem.discountPercentage != null ? String(editItem.discountPercentage) : "0",
                taxPercentage: editItem.taxPercentage != null ? String(editItem.taxPercentage) : "0",
                stockCount: editItem.stockCount != null ? String(editItem.stockCount) : "0",
                status: editItem.status || "active"
            });

            if (editItem.image) {
                const cleanUrl = String(editItem.image).split("?")[0].split("#")[0];
                const extractedName = cleanUrl.split("/").filter(Boolean).pop() || "product-image.jpg";
                setMainImage({
                    isExistingUrl: true,
                    file: { name: decodeURIComponent(extractedName) },
                    preview: editItem.image,
                    originalPreview: editItem.image,
                    dataUrl: undefined
                });
            }
        } else if (editId) {
            (async () => {
                try {
                    const res = await itemService.get(editId);
                    if (res.success && res.data) {
                        const item = res.data;
                        setFormData({
                            name: item.name || "",
                            category_id: item.category_id != null ? String(item.category_id) : "",
                            description: item.description || "",
                            price: item.price != null ? String(item.price) : "",
                            discountPercentage: item.discountPercentage != null ? String(item.discountPercentage) : "0",
                            taxPercentage: item.taxPercentage != null ? String(item.taxPercentage) : "0",
                            stockCount: item.stockCount != null ? String(item.stockCount) : "0",
                            status: item.status || "active"
                        });

                        if (item.image) {
                            const cleanUrl = String(item.image).split("?")[0].split("#")[0];
                            const extractedName = cleanUrl.split("/").filter(Boolean).pop() || "product-image.jpg";
                            setMainImage({
                                isExistingUrl: true,
                                file: { name: decodeURIComponent(extractedName) },
                                preview: item.image,
                                originalPreview: item.image,
                                dataUrl: undefined
                            });
                        }
                    }
                } catch (err) {
                    console.error("Failed to load item for editing:", err);
                    setError(err.response?.data?.message || "Failed to load product details");
                }
            })();
        }
    }, [editId, editItem]);

    // Live pricing calculations
    const pricingSummary = useMemo(() => {
        const p = Math.max(0, Number(formData.price) || 0);
        const discPct = Math.max(0, Math.min(100, Number(formData.discountPercentage) || 0));
        const taxPct = Math.max(0, Math.min(100, Number(formData.taxPercentage) || 0));

        const discountAmount = p * (discPct / 100);
        const taxableAmount = Math.max(0, p - discountAmount);
        const taxAmount = taxableAmount * (taxPct / 100);
        const finalPrice = taxableAmount + taxAmount;

        return {
            basePrice: p,
            discountAmount,
            taxableAmount,
            taxAmount,
            finalPrice
        };
    }, [formData.price, formData.discountPercentage, formData.taxPercentage]);

    // ------------------------------------------------------------------------
    // IMAGE HANDLING: DRAG & DROP, VALIDATION, CROP
    // ------------------------------------------------------------------------
    const validateImage = (file) => {
        if (!file.type.startsWith("image/")) {
            return "Please select a valid image file.";
        }
        if (file.size > MAX_IMAGE_SIZE) {
            return "Image must be 5 MB or smaller.";
        }
        return "";
    };

    const handleMainImageFiles = (files) => {
        const file = files[0];
        if (!file) return;

        const err = validateImage(file);
        if (err) {
            setImageError(err);
            return;
        }

        setImageError("");
        if (mainImage?.preview?.startsWith("blob:")) {
            URL.revokeObjectURL(mainImage.preview);
        }

        const originalPreview = URL.createObjectURL(file);
        setMainImage({
            isNewUpload: true,
            file,
            preview: originalPreview,
            originalPreview,
            dataUrl: undefined
        });
    };

    const removeMainImage = () => {
        if (mainImage?.preview?.startsWith("blob:")) {
            URL.revokeObjectURL(mainImage.preview);
        }
        setMainImage(null);
        setMainBucketUrlInput("");
        setImageError("");
    };

    const saveCroppedImage = (dataUrl) => {
        setMainImage((prev) => (prev ? { ...prev, isNewUpload: true, dataUrl, preview: dataUrl } : prev));
        setCropTarget(null);
    };

    // Apply Direct Bucket URL input
    const handleApplyBucketUrl = (explicitUrl = null) => {
        const raw = typeof explicitUrl === "string" ? explicitUrl : mainBucketUrlInput;
        const trimmed = (raw || "").trim();
        if (!trimmed) return;
        if (!/^https?:\/\//i.test(trimmed)) {
            setImageError("Please enter a valid HTTP/HTTPS image URL.");
            return;
        }

        const cleanUrl = trimmed.split("?")[0].split("#")[0];
        const extractedName = cleanUrl.split("/").filter(Boolean).pop() || "product-image.jpg";

        setMainImage({
            isNewUpload: false,
            file: { name: decodeURIComponent(extractedName) },
            preview: trimmed,
            originalPreview: trimmed,
            dataUrl: undefined
        });
        setMainBucketUrlInput("");
        setImageError("");
    };

    // Copy bucket link to clipboard
    const handleCopyLink = async (url) => {
        if (!url) return;
        try {
            await navigator.clipboard.writeText(url);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2000);
        } catch {
            // fallback
        }
    };

    // ------------------------------------------------------------------------
    // QUICK CATEGORY CREATION
    // ------------------------------------------------------------------------
    const handleCreateQuickCategory = async (e) => {
        e.preventDefault();
        if (!quickCategoryName.trim()) return;

        setQuickCategoryLoading(true);
        try {
            const res = await categoryService.create({
                name: quickCategoryName.trim(),
                description: quickCategoryDesc.trim() || null,
                status: "active"
            });
            if (res.success && res.data) {
                await loadCategories();
                setFormData((prev) => ({ ...prev, category_id: String(res.data.id) }));
                setShowQuickCategoryModal(false);
                setQuickCategoryName("");
                setQuickCategoryDesc("");
                setNotice(`Category "${res.data.name}" created and selected.`);
                setTimeout(() => setNotice(""), 3500);
            }
        } catch (catErr) {
            setError(catErr.response?.data?.message || "Failed to create category");
        } finally {
            setQuickCategoryLoading(false);
        }
    };

    // ------------------------------------------------------------------------
    // FORM SUBMISSION (ONLY R2 LINK IS SAVED TO DB)
    // ------------------------------------------------------------------------
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.name.trim()) {
            setError("Product Name is required.");
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }

        setIsSaving(true);
        setError("");

        try {
            // 1. Upload image to Cloudflare R2 if it is a new file or cropped dataUrl
            let r2ImageUrl = null;
            if (mainImage) {
                const isNew =
                    Boolean(mainImage.isNewUpload) ||
                    mainImage.file instanceof File ||
                    (typeof mainImage.preview === "string" && mainImage.preview.startsWith("blob:")) ||
                    (typeof mainImage.dataUrl === "string" && mainImage.dataUrl.startsWith("data:"));

                if (isNew) {
                    // Upload to Cloudflare R2 (compression controlled by user checkbox)
                    const fallbackName = mainImage.file?.name || "product-image.jpg";
                    r2ImageUrl = await uploadToR2IfNeeded(mainImage, "Product", fallbackName, compressImage);
                } else if (typeof mainImage.preview === "string" && (/^https?:\/\//i.test(mainImage.preview) || mainImage.preview.startsWith("/api/"))) {
                    // Existing unchanged Cloudflare R2 link, keep as-is
                    r2ImageUrl = mainImage.preview.split("?")[0];
                }
            }

            // 2. Prepare payload corresponding strictly to MySQL `item` table
            const payload = {
                name: formData.name.trim(),
                category_id: formData.category_id ? Number(formData.category_id) : null,
                description: formData.description.trim() || null,
                image: r2ImageUrl, // ONLY the public R2 URL is saved to MySQL database
                price: Number(formData.price) || 0,
                discountPercentage: Number(formData.discountPercentage) || 0,
                taxPercentage: Number(formData.taxPercentage) || 0,
                stockCount: parseInt(formData.stockCount, 10) || 0,
                status: formData.status
            };

            // 3. Save to backend database API
            if (isEdit) {
                await itemService.update(editId, payload);
            } else {
                await itemService.create(payload);
            }

            // 4. Navigate back to products list
            navigate("/products");
        } catch (err) {
            console.error("Save product failed:", err);
            const msg = err.response?.data?.message || err.message || "Failed to save product. Please try again.";
            setError(msg);
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50/60 pb-20">
            {/* TOP HEADER */}
            <div className="bg-white border-b border-gray-200">
                <div className="w-full px-2 sm:px-3 py-4">
                    <button
                        type="button"
                        onClick={() => navigate("/products")}
                        className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-green-700 transition"
                    >
                        <ArrowLeft size={15} />
                        <span>Back to Products</span>
                    </button>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <h1 className="text-xl font-bold text-gray-900 tracking-tight sm:text-2xl">
                                    {isEdit ? "Edit Product" : "Add New Product"}
                                </h1>
                                <span className="inline-flex rounded-md border border-green-200 bg-green-50 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
                                    {isEdit ? "Editing Mode" : "New Product"}
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-gray-500">
                                Product details will be recorded in Database.
                            </p>
                        </div>

                        {/* Top Action Buttons */}
                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => navigate("/products")}
                                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={isSaving}
                                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-green-700 rounded-lg hover:bg-green-800 transition shadow-sm disabled:opacity-50"
                            >
                                {isSaving ? (
                                    <>
                                        <RefreshCw size={14} className="animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <Save size={14} />
                                        <span>{isEdit ? "Update Product" : "Save Product"}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* ALERTS */}
                    {notice && (
                        <div className="mt-4 flex items-center justify-between p-3.5 text-xs text-green-800 bg-green-50 border border-green-200 rounded-lg animate-fadeIn">
                            <div className="flex items-center gap-2 font-medium">
                                <CheckCircle2 size={16} className="text-green-600 shrink-0" />
                                <span>{notice}</span>
                            </div>
                            <button onClick={() => setNotice("")} className="text-green-600 hover:text-green-800">
                                <X size={14} />
                            </button>
                        </div>
                    )}
                    {error && (
                        <div className="mt-4 flex items-center justify-between p-3.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg animate-fadeIn">
                            <div className="flex items-center gap-2 font-medium">
                                <AlertCircle size={16} className="text-rose-600 shrink-0" />
                                <span>{error}</span>
                            </div>
                            <button onClick={() => setError("")} className="text-rose-600 hover:text-rose-800">
                                <X size={14} />
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* MAIN FORM BODY */}
            <div className="w-full px-2 sm:px-3 pt-6">
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                    {/* SECTION 1: BASIC INFORMATION */}
                    <Section
                        number="1"
                        title="Basic Information"
                        description="Enter the item name, category assignment, and product description."
                    >
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            {/* Product Name */}
                            <div>
                                <label className={labelClass}>
                                    Product Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Organic Moringa Powder 250g"
                                    className={inputClass}
                                />
                            </div>

                            {/* Category Dropdown */}
                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className={labelClass}>Category</label>
                                    <button
                                        type="button"
                                        onClick={() => setShowQuickCategoryModal(true)}
                                        className="text-xs font-semibold text-green-700 hover:underline inline-flex items-center gap-1"
                                    >
                                        <Plus size={12} /> Add Category
                                    </button>
                                </div>
                                <select
                                    value={formData.category_id}
                                    onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                                    className={inputClass}
                                >
                                    <option value="">-- Select Category --</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Description */}
                            <div className="md:col-span-2">
                                <label className={labelClass}>Description</label>
                                <textarea
                                    rows="4"
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    placeholder="Describe product characteristics, benefits, ingredients, or usage instructions..."
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    </Section>

                    {/* SECTION 2: PRODUCT IMAGES & MEDIA (OLD MODEL FEATURES) */}
                    <Section
                        number="2"
                        title="Product Images &amp; Media"
                        description="Drag and drop image here or click to browse. Features built-in crop, zoom, and automated R2 compression."
                    >
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                <label className={labelClass}>Main Product Image</label>
                                
                                {/* Compression Toggle Checkbox */}
                                <label className="inline-flex items-center gap-2 cursor-pointer select-none bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-100 transition shadow-2xs">
                                    <input
                                        type="checkbox"
                                        checked={compressImage}
                                        onChange={(e) => setCompressImage(e.target.checked)}
                                        className="h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500 accent-green-600"
                                    />
                                    <span className="text-xs font-semibold text-gray-800">
                                        Compress image on upload
                                    </span>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                        compressImage
                                            ? "bg-green-100 text-green-800"
                                            : "bg-gray-200 text-gray-700"
                                    }`}>
                                        {compressImage ? "Enabled" : "Original"}
                                    </span>
                                </label>
                            </div>

                            {mainImage ? (
                                <div className="space-y-3">
                                    {/* Preview Box with Crop and Remove Buttons + Drag & Drop to Replace */}
                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setReplaceDragging(true);
                                        }}
                                        onDragLeave={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setReplaceDragging(false);
                                        }}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setReplaceDragging(false);
                                            const dropped = Array.from(e.dataTransfer.files || []);
                                            if (dropped.length > 0) {
                                                handleMainImageFiles(dropped);
                                                return;
                                            }
                                            if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
                                                const itemFiles = [];
                                                for (let i = 0; i < e.dataTransfer.items.length; i++) {
                                                    const it = e.dataTransfer.items[i];
                                                    if (it.kind === "file") {
                                                        const f = it.getAsFile();
                                                        if (f) itemFiles.push(f);
                                                    }
                                                }
                                                if (itemFiles.length > 0) {
                                                    handleMainImageFiles(itemFiles);
                                                    return;
                                                }
                                            }
                                            const uri = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("URL") || e.dataTransfer.getData("text/plain");
                                            if (uri && /^https?:\/\//i.test(uri.trim())) {
                                                axios
                                                    .get(uri.trim(), { responseType: "blob" })
                                                    .then((r) => r.data)
                                                    .then((blob) => {
                                                        const clean = uri.trim().split("?")[0].split("#")[0];
                                                        const name = clean.split("/").filter(Boolean).pop() || "dragged-image.jpg";
                                                        const f = new File([blob], name, { type: blob.type || "image/jpeg" });
                                                        handleMainImageFiles([f]);
                                                    })
                                                    .catch(() => {
                                                        setMainBucketUrlInput(uri.trim());
                                                        handleApplyBucketUrl();
                                                    });
                                            }
                                        }}
                                        className={`relative flex min-h-64 items-center justify-center rounded-xl border p-4 bg-white shadow-xs overflow-hidden transition ${
                                            replaceDragging ? "border-green-600 bg-green-50/60 ring-2 ring-green-500" : "border-gray-200"
                                        }`}
                                    >
                                        {replaceDragging && (
                                            <div className="absolute inset-0 bg-green-900/60 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20 transition">
                                                <Upload size={32} className="animate-bounce" />
                                                <span className="text-xs font-bold mt-2">Drop image here to replace</span>
                                            </div>
                                        )}
                                        <img
                                            src={mainImage.preview}
                                            alt="Product preview"
                                            className="max-h-60 max-w-full rounded-lg object-contain"
                                            onError={(e) => {
                                                e.target.onerror = null;
                                                e.target.src = "https://placehold.co/400x300/e2e8f0/64748b?text=Image";
                                            }}
                                        />

                                        {/* Action Buttons inside Preview Box */}
                                        <div className="absolute bottom-3 left-3 flex items-center gap-2">
                                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-green-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-800 shadow-md transition">
                                                <ImagePlus size={14} />
                                                <span>Change Image</span>
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={(e) => {
                                                        handleMainImageFiles(Array.from(e.target.files || []));
                                                        e.target.value = "";
                                                    }}
                                                    className="hidden"
                                                />
                                            </label>

                                            <button
                                                type="button"
                                                onClick={() => setCropTarget({
                                                    type: "main",
                                                    src: mainImage.preview,
                                                    originalSrc: mainImage.originalPreview || mainImage.preview
                                                })}
                                                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-100 border border-gray-200 shadow-md transition"
                                            >
                                                <Crop size={14} />
                                                <span>Crop / Zoom</span>
                                            </button>
                                        </div>

                                        {/* Remove Action Button */}
                                        <button
                                            type="button"
                                            onClick={removeMainImage}
                                            className="absolute right-3 top-3 rounded-full bg-rose-600 p-2 text-white hover:bg-rose-700 shadow-md transition"
                                            aria-label="Remove image"
                                            title="Remove image"
                                        >
                                            <X size={15} />
                                        </button>
                                    </div>

                                    {/* Link Card Feature Below Image */}
                                    <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-3.5 shadow-xs">
                                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                                            <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                                                <Link2 size={14} className="text-green-700 shrink-0" />
                                                <span className="font-bold text-gray-900 font-mono">
                                                    {getDisplayFileName(mainImage.file, mainImage.preview || mainImage.dataUrl, "Product Image")}
                                                </span>
                                            </span>
                                            {typeof mainImage.preview === "string" && /^https?:\/\//i.test(mainImage.preview) && !mainImage.dataUrl?.startsWith("data:") ? (
                                                <span className="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-800 border border-green-200">
                                                    <Check size={11} />
                                                    Active Bucket Link
                                                </span>
                                            ) : (
                                                <span className="text-[10px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                                    Ready for upload to R2 Bucket (herbsgreen-storage-products) on save
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                            <input
                                                type="text"
                                                readOnly
                                                value={
                                                    typeof mainImage.preview === "string" && /^https?:\/\//i.test(mainImage.preview) && !mainImage.dataUrl?.startsWith("data:")
                                                        ? mainImage.preview
                                                        : "(Local image ready - will get permanent Cloudflare R2 link on save)"
                                                }
                                                className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-mono outline-none ${
                                                    typeof mainImage.preview === "string" && /^https?:\/\//i.test(mainImage.preview) && !mainImage.dataUrl?.startsWith("data:")
                                                        ? "border-green-300 bg-green-50/50 text-green-900"
                                                        : "border-gray-200 bg-white text-gray-500"
                                                }`}
                                            />

                                            {typeof mainImage.preview === "string" && /^https?:\/\//i.test(mainImage.preview) && (
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopyLink(mainImage.preview)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 shadow-xs"
                                                        title="Copy bucket link"
                                                    >
                                                        {copiedLink ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
                                                        <span>{copiedLink ? "Copied" : "Copy"}</span>
                                                    </button>
                                                    <a
                                                        href={mainImage.preview}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 shadow-xs"
                                                        title="Open in new tab"
                                                    >
                                                        <ExternalLink size={13} />
                                                        <span>Open</span>
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {/* Drag & Drop Zone */}
                                    <ImageDropZone
                                        title="Drag and drop your product image here"
                                        subtitle="or click to browse files"
                                        onFiles={handleMainImageFiles}
                                    />

                                    {/* Direct R2 Bucket Link Input */}
                                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                            Or enter existing Cloudflare R2 bucket link directly:
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="url"
                                                value={mainBucketUrlInput}
                                                onChange={(e) => setMainBucketUrlInput(e.target.value)}
                                                placeholder="https://pub-....r2.dev/Product/your-image.jpg"
                                                className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-mono text-gray-800 outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600"
                                            />
                                            <button
                                                type="button"
                                                onClick={handleApplyBucketUrl}
                                                className="rounded-lg bg-green-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800 transition"
                                            >
                                                Apply Link
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {imageError && (
                                <p className="text-xs text-rose-600 font-medium flex items-center gap-1">
                                    <AlertCircle size={14} />
                                    <span>{imageError}</span>
                                </p>
                            )}
                        </div>
                    </Section>

                    {/* SECTION 3: PRICING & TAXATION */}
                    <Section
                        number="3"
                        title="Pricing &amp; Discounts"
                        description="Set base selling price, discount rate, and applicable tax / GST percentage."
                    >
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                            {/* Base Price */}
                            <div>
                                <label className={labelClass}>
                                    Base Price (₹) <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">₹</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        value={formData.price}
                                        onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                        placeholder="0.00"
                                        className="w-full rounded-lg border border-gray-300 bg-white pl-8 pr-3.5 py-2.5 text-xs font-bold text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
                                    />
                                </div>
                            </div>

                            {/* Discount Percentage */}
                            <div>
                                <label className={labelClass}>Discount Rate (%)</label>
                                <div className="relative">
                                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">%</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max="100"
                                        value={formData.discountPercentage}
                                        onChange={(e) => setFormData({ ...formData, discountPercentage: e.target.value })}
                                        placeholder="0"
                                        className="w-full rounded-lg border border-gray-300 bg-white pl-3.5 pr-8 py-2.5 text-xs font-bold text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
                                    />
                                </div>
                            </div>

                            {/* Tax Rate */}
                            <div>
                                <label className={labelClass}>Tax / GST Rate (%)</label>
                                <div className="relative">
                                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">%</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max="100"
                                        value={formData.taxPercentage}
                                        onChange={(e) => setFormData({ ...formData, taxPercentage: e.target.value })}
                                        placeholder="0"
                                        className="w-full rounded-lg border border-gray-300 bg-white pl-3.5 pr-8 py-2.5 text-xs font-bold text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* LIVE PRICING BREAKDOWN CARD */}
                        <div className="p-4 bg-green-50/70 border border-green-200 rounded-xl space-y-2 mt-2">
                            <h3 className="text-xs font-bold text-green-900 uppercase tracking-wider mb-2">
                                Customer Price Computation
                            </h3>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                <div className="p-3 bg-white rounded-lg border border-green-100 shadow-2xs">
                                    <span className="text-gray-500 text-[11px] block">Base Price:</span>
                                    <span className="font-bold text-gray-900 text-sm">
                                        {formatCurrency(pricingSummary.basePrice)}
                                    </span>
                                </div>
                                <div className="p-3 bg-white rounded-lg border border-green-100 shadow-2xs">
                                    <span className="text-amber-700 text-[11px] block">
                                        Discount ({formData.discountPercentage}%):
                                    </span>
                                    <span className="font-bold text-amber-800 text-sm">
                                        -{formatCurrency(pricingSummary.discountAmount)}
                                    </span>
                                </div>
                                <div className="p-3 bg-white rounded-lg border border-green-100 shadow-2xs">
                                    <span className="text-purple-700 text-[11px] block">
                                        Tax / GST ({formData.taxPercentage}%):
                                    </span>
                                    <span className="font-bold text-purple-800 text-sm">
                                        +{formatCurrency(pricingSummary.taxAmount)}
                                    </span>
                                </div>
                                <div className="p-3 bg-emerald-700 text-white rounded-lg shadow-sm">
                                    <span className="text-emerald-100 text-[11px] block font-medium">Final Selling Price:</span>
                                    <span className="font-extrabold text-white text-base">
                                        {formatCurrency(pricingSummary.finalPrice)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </Section>

                    {/* SECTION 4: INVENTORY & STATUS */}
                    <Section
                        number="4"
                        title="Inventory &amp; Status"
                        description="Record in-stock quantity and active status for document vouchers and billing."
                    >
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            {/* Stock Count */}
                            <div>
                                <label className={labelClass}>Stock Quantity (Units)</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={formData.stockCount}
                                    onChange={(e) => setFormData({ ...formData, stockCount: e.target.value })}
                                    placeholder="0"
                                    className={inputClass}
                                />
                            </div>

                            {/* Status */}
                            <div>
                                <label className={labelClass}>Product Status</label>
                                <div className="flex items-center gap-6 pt-2 text-xs font-semibold text-gray-700">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="prodStatus"
                                            value="active"
                                            checked={formData.status === "active"}
                                            onChange={() => setFormData({ ...formData, status: "active" })}
                                            className="text-green-600 focus:ring-green-500"
                                        />
                                        <span>Active (Available for billing)</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="prodStatus"
                                            value="inactive"
                                            checked={formData.status === "inactive"}
                                            onChange={() => setFormData({ ...formData, status: "inactive" })}
                                            className="text-green-600 focus:ring-green-500"
                                        />
                                        <span>Inactive</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </Section>

                    {/* BOTTOM ACTION BAR */}
                    <div className="flex items-center justify-end gap-3 pt-3">
                        <button
                            type="button"
                            onClick={() => navigate("/products")}
                            className="px-5 py-2.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-green-700 rounded-lg hover:bg-green-800 transition shadow-sm disabled:opacity-50"
                        >
                            {isSaving ? (
                                <>
                                    <RefreshCw size={14} className="animate-spin" />
                                    <span>Saving Product...</span>
                                </>
                            ) : (
                                <>
                                    <Save size={14} />
                                    <span>{isEdit ? "Update Product" : "Save Product"}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            {/* CROP EDITOR MODAL */}
            {cropTarget && (
                <CropEditor
                    src={cropTarget.src}
                    originalSrc={cropTarget.originalSrc}
                    onClose={() => setCropTarget(null)}
                    onSave={saveCroppedImage}
                />
            )}

            {/* QUICK CATEGORY MODAL */}
            {showQuickCategoryModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
                    <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-sm overflow-hidden p-5">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <h3 className="font-bold text-gray-900 text-sm">Add New Category</h3>
                            <button
                                onClick={() => setShowQuickCategoryModal(false)}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateQuickCategory} className="pt-4 space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                    Category Name <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={quickCategoryName}
                                    onChange={(e) => setQuickCategoryName(e.target.value)}
                                    placeholder="e.g. Herbal Teas"
                                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                    Description
                                </label>
                                <textarea
                                    rows="2"
                                    value={quickCategoryDesc}
                                    onChange={(e) => setQuickCategoryDesc(e.target.value)}
                                    placeholder="Optional description"
                                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                                />
                            </div>
                            <div className="pt-2 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowQuickCategoryModal(false)}
                                    className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={quickCategoryLoading}
                                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-green-700 rounded-lg hover:bg-green-800 flex items-center gap-1 shadow-sm"
                                >
                                    {quickCategoryLoading && <RefreshCw size={12} className="animate-spin" />}
                                    <span>Create</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
