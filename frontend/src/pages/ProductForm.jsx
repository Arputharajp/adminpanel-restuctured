
import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ImagePlus,
  Plus,
  Trash2,
  Save,
  X,
  RotateCcw,
  Upload,
} from "lucide-react";
import { clearPreloadedCatalogDataOnce } from "../helper";
import { uploadProductImageIfNeeded } from "../services/productImageServices";

const initialForm = {
  name: "",
  sku: "",
  brand: "",
  category: "",
  subcategory: "",
  tags: "",
  shortDescription: "",
  description: "",

  mrp: "",
  sellingPrice: "",
  purchaseCost: "",
  currency: "INR",
  taxRate: "0",
  discountType: "percentage",
  discountValue: "0",
  offerStartDate: "",
  offerEndDate: "",

  stockQuantity: "0",
  lowStockQuantity: "5",
  warehouse: "",
  allowBackorders: false,

  hasVariants: false,
  variants: [
    { size: "", color: "", weight: "", sku: "", price: "", stock: "" },
  ],

  material: "",
  customAttributes: "",
  dimensions: "",
  netWeight: "",
  manufacturer: "",
  countryOfOrigin: "",
  expiryDate: "",
  warranty: "",

  shippingWeight: "",
  length: "",
  width: "",
  height: "",
  shippingClass: "standard",
  deliveryInfo: "",
  freeShipping: false,

  visibility: "public",
  displayOrder: "0",
  relatedProducts: "",
  publishDate: "",
  featured: false,
  showOnHomepage: false,

  slug: "",
  seoTitle: "",
  metaDescription: "",
  seoKeywords: "",
  imageAltText: "",

  status: "draft",
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 8;

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-green-600 focus:ring-2 focus:ring-green-100";

const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";

function createSlug(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read image."));
    reader.readAsDataURL(file);
  });
}

function Section({ number, title, description, children }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-50 text-sm font-bold text-green-800">
            {number}
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {title}
            </h2>
            <p className="mt-1 text-sm text-gray-500">{description}</p>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">{children}</div>
    </section>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  error,
  required = false,
  type = "text",
  placeholder = "",
  min,
  max,
  step,
}) {
  return (
    <div>
      <label htmlFor={name} className={labelClass}>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={value ?? ""}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        min={min}
        max={max}
        step={step}
        className={`${inputClass} ${
          error ? "border-red-500" : ""
        }`}
      />

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function TextAreaField({
  label,
  name,
  value,
  onChange,
  placeholder = "",
  rows = 3,
}) {
  return (
    <div>
      <label htmlFor={name} className={labelClass}>
        {label}
      </label>

      <textarea
        id={name}
        name={name}
        value={value ?? ""}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        className={`${inputClass} resize-y`}
      />
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  required = false,
}) {
  return (
    <div>
      <label htmlFor={name} className={labelClass}>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <select
        id={name}
        name={name}
        value={value ?? ""}
        onChange={onChange}
        required={required}
        className={inputClass}
      >
        <option value="">Select {label.toLowerCase()}</option>

        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ToggleField({ label, name, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 p-3.5 transition hover:border-green-300">
      <input
        type="checkbox"
        name={name}
        checked={Boolean(checked)}
        onChange={onChange}
        className="h-4 w-4 rounded border-gray-300 text-green-700 focus:ring-green-500"
      />
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  );
}

function ImageDropZone({
  title,
  subtitle,
  multiple = false,
  disabled = false,
  onFiles,
}) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    if (!disabled) {
      onFiles(Array.from(event.dataTransfer.files || []));
    }
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`flex min-h-60 flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
        dragging
          ? "border-green-600 bg-green-50"
          : "border-gray-300 hover:border-green-500"
      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-700">
        <Upload size={22} />
      </div>

      <p className="mt-4 text-sm font-medium text-gray-800">{title}</p>
      <p className="mt-1 text-sm text-gray-500">{subtitle}</p>

      <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-green-800">
        <ImagePlus size={16} />
        {multiple ? "Select Images" : "Browse Files"}

        <input
          type="file"
          accept="image/*"
          multiple={multiple}
          disabled={disabled}
          onChange={(event) => {
            onFiles(Array.from(event.target.files || []));
            event.target.value = "";
          }}
          className="hidden"
        />
      </label>

      <p className="mt-3 text-xs text-gray-400">
        Image files only · Maximum 5 MB per image
      </p>
    </div>
  );
}


function CropEditor({ src, originalSrc, onClose, onSave }) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [ratio, setRatio] = useState("4:5");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [frame, setFrame] = useState({ width: 300, height: 375 });
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const dragStart = React.useRef(null);
  const frameRef = React.useRef(null);
  const imageRef = React.useRef(null);
  // The editor's outer preview stays fixed. "Original" uses the uploaded
  // image's natural aspect ratio instead of forcing it into 1:1 or 4:5.
  const PREVIEW_WIDTH = 244;
  const PREVIEW_HEIGHT = 305;
  const loadedImage = imageRef.current;
  const rotated = Math.abs(rotation % 180) === 90;
  const naturalWidth = loadedImage
    ? (rotated ? loadedImage.naturalHeight : loadedImage.naturalWidth)
    : PREVIEW_WIDTH;
  const naturalHeight = loadedImage
    ? (rotated ? loadedImage.naturalWidth : loadedImage.naturalHeight)
    : PREVIEW_HEIGHT;
  const originalRatio = naturalWidth && naturalHeight ? naturalWidth / naturalHeight : 4 / 5;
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
      y: dragStart.current.oy + event.clientY - dragStart.current.y,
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
      // Wait for the browser to finish decoding the selected image before
      // reading its natural dimensions or drawing it to a canvas.
      if (!image.complete || !image.naturalWidth || !image.naturalHeight) {
        await new Promise((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error("Image loading timed out.")), 10000);
          image.onload = () => { window.clearTimeout(timeout); resolve(); };
          image.onerror = () => { window.clearTimeout(timeout); reject(new Error("The selected image could not be loaded.")); };
        });
      }
      if (!image.naturalWidth || !image.naturalHeight) {
        throw new Error("The selected image has invalid dimensions.");
      }
      // Rotate the original image first so the exported crop matches the preview.
      const rotatedCanvas = document.createElement("canvas");
      const quarterTurn = Math.abs(rotation % 180) === 90;
      const sourceWidth = quarterTurn ? image.naturalHeight : image.naturalWidth;
      const sourceHeight = quarterTurn ? image.naturalWidth : image.naturalHeight;
      rotatedCanvas.width = sourceWidth;
      rotatedCanvas.height = sourceHeight;
      const rotatedContext = rotatedCanvas.getContext("2d");
      if (!rotatedContext) throw new Error("Could not rotate image.");
      rotatedContext.translate(sourceWidth / 2, sourceHeight / 2);
      rotatedContext.rotate((rotation * Math.PI) / 180);
      rotatedContext.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

      // When Original is selected with untouched controls, keep the uploaded
      // image exactly as it is rather than re-encoding or cropping it.
      if (ratio === "Original" && zoom === 1 && offset.x === 0 && offset.y === 0 && rotation === 0) {
        onSave(activeSrc);
        return;
      }

      const boxWidth = frame.width;
      const boxHeight = frame.height;
      const scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight) * zoom;
      const renderedWidth = sourceWidth * scale;
      const renderedHeight = sourceHeight * scale;
      const left = (boxWidth - renderedWidth) / 2 + offset.x;
      const top = (boxHeight - renderedHeight) / 2 + offset.y;
      // Keep the crop rectangle inside the rotated source image. Dragging the
      // image to an extreme edge must never produce zero/negative canvas sizes.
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
        throw new Error("The browser could not export the cropped image.");
      }
      onSave(croppedDataUrl);
    } catch (error) {
      console.error("Unable to crop image:", error);
      alert(`Unable to crop this image: ${error?.message || "Please try again."}`);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Edit image">
      <div className="w-full max-w-xl rounded-xl bg-white p-4 shadow-2xl sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Edit image</h2>
            <p className="mt-1 text-sm text-gray-500">Choose an aspect ratio and adjust the crop.</p>
          </div>
          <button type="button" onClick={onClose} className="px-1 py-1 text-sm text-gray-500 hover:text-gray-900">Close</button>
        </div>

        <div className="mb-4 flex justify-center">
          <div className="flex h-[325px] w-[264px] items-center justify-center rounded-xl border-[10px] border-gray-100 bg-gray-100">
            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative overflow-hidden bg-white ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
              style={{ width: `${cropWidth}px`, height: `${cropHeight}px`, maxWidth: `${PREVIEW_WIDTH}px`, maxHeight: `${PREVIEW_HEIGHT}px`, touchAction: "none" }}
            >
              <img
                ref={imageRef}
                src={activeSrc}
                alt="Crop preview"
                draggable="false"
                onLoad={(event) => { const loaded = event.currentTarget; const ratioNow = ratio === "Original" && loaded.naturalWidth && loaded.naturalHeight ? loaded.naturalWidth / loaded.naturalHeight : ratioValue; const widthNow = Math.min(PREVIEW_WIDTH, PREVIEW_HEIGHT * ratioNow); setFrame({ width: widthNow, height: widthNow / ratioNow }); }}
                className="pointer-events-none absolute max-w-none select-none"
                style={{
                  width: `${renderedWidth}px`,
                  height: `${renderedHeight}px`,
                  left: `calc(50% - ${renderedWidth / 2}px + ${offset.x}px)`,
                  top: `calc(50% - ${renderedHeight / 2}px + ${offset.y}px)`,
                  transform: `rotate(${rotation}deg)`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-gray-600">Ratio</span>
          <button type="button" onClick={() => { setRatio("1:1"); setOffset({ x: 0, y: 0 }); }} className={`rounded-lg border px-3 py-2 text-sm font-medium ${ratio === "1:1" ? "border-green-700 bg-green-700 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}>1:1</button>
          <button type="button" onClick={() => { setRatio("4:5"); setOffset({ x: 0, y: 0 }); }} className={`rounded-lg border px-3 py-2 text-sm font-medium ${ratio === "4:5" ? "border-green-700 bg-green-700 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}>4:5</button>
          <button
            type="button"
            onClick={() => {
              setActiveSrc(originalSrc || src);
              setRatio("Original");
              setZoom(1);
              setOffset({ x: 0, y: 0 });
              setRotation(0);
            }}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            title="Keep the uploaded image's original aspect ratio and reset edits"
          >
            Original
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-sm text-gray-700">
            <label htmlFor="crop-zoom">Zoom</label>
            <span>{zoom.toFixed(1)}x</span>
          </div>
          <input id="crop-zoom" type="range" min="1" max="3" step="0.1" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="w-full accent-green-700" />
          <p className="mt-2 text-xs text-gray-500">The crop is centered. Use zoom or drag the image to adjust how much is included.</p>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
          <button type="button" disabled={busy} onClick={saveCrop} className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60">
            {busy ? "Applying..." : "Apply crop"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProductForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const editProduct = location.state?.product;
  const isEdit = Boolean(location.state?.isEdit && editProduct);

  const [form, setForm] = useState(() => {
    if (editProduct) {
      return {
        ...initialForm,
        ...editProduct,
        tags: Array.isArray(editProduct.tags) ? editProduct.tags.join(", ") : (editProduct.tags || ""),
        relatedProducts: Array.isArray(editProduct.relatedProducts) ? editProduct.relatedProducts.join(", ") : (editProduct.relatedProducts || ""),
        variants: editProduct.variants?.length ? editProduct.variants.map((v) => ({ ...v })) : initialForm.variants.map((v) => ({ ...v })),
      };
    }
    return {
      ...initialForm,
      variants: initialForm.variants.map((variant) => ({ ...variant })),
    };
  });
  const [errors, setErrors] = useState({});
  const [mainImage, setMainImage] = useState(() => {
    if (editProduct?.mainImage) {
      return { preview: editProduct.mainImage, originalPreview: editProduct.mainImage, dataUrl: editProduct.mainImage };
    }
    return null;
  });
  const [gallery, setGallery] = useState(() => {
    if (Array.isArray(editProduct?.gallery)) {
      return editProduct.gallery.map((img) => ({ preview: img, originalPreview: img, dataUrl: img }));
    }
    return [];
  });
  const [isSaving, setIsSaving] = useState(false);
  const [cropTarget, setCropTarget] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  // Keep the latest image state available to the unmount cleanup. Object URLs
  // must not be revoked whenever image state changes: the crop editor may be
  // saving the same URL (especially when Original is selected), which would
  // immediately break the image with ERR_FILE_NOT_FOUND.
  const mainImageRef = React.useRef(mainImage);
  const galleryRef = React.useRef(gallery);
  mainImageRef.current = mainImage;
  galleryRef.current = gallery;

  useEffect(() => {
    return () => {
      const currentMain = mainImageRef.current;
      const currentGallery = galleryRef.current;
      const urls = new Set([currentMain?.preview, currentMain?.originalPreview, ...currentGallery.flatMap((image) => [image.preview, image.originalPreview])]);
      urls.forEach((url) => {
        if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
      });
    };
  }, []);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((previous) => {
      const next = {
        ...previous,
        [name]: type === "checkbox" ? checked : value,
      };

      if (name === "name" && !previous.slug) {
        next.slug = createSlug(value);
      }

      return next;
    });

    setErrors((previous) => ({
      ...previous,
      [name]: "",
      form: "",
    }));
  };

  const validateImage = (file) => {
    if (!file.type.startsWith("image/")) {
      return "Please select a valid image file.";
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return "Each image must be 5 MB or smaller.";
    }

    return "";
  };

  const handleMainImageFiles = (files) => {
    const file = files[0];
    if (!file) return;

    const error = validateImage(file);

    if (error) {
      setErrors((previous) => ({ ...previous, mainImage: error }));
      return;
    }

    setErrors((previous) => ({ ...previous, mainImage: "" }));

    setMainImage((previous) => {
      const oldUrls = new Set([previous?.preview, previous?.originalPreview]);
      oldUrls.forEach((url) => { if (url?.startsWith("blob:")) URL.revokeObjectURL(url); });
      const originalPreview = URL.createObjectURL(file);
      return { file, preview: originalPreview, originalPreview };
    });
  };

  const saveCroppedImage = (dataUrl) => {
    if (cropTarget?.type === "main") {
      setMainImage((previous) => previous ? { ...previous, dataUrl, preview: dataUrl } : previous);
    } else if (cropTarget?.type === "gallery") {
      setGallery((previous) => previous.map((image, index) =>
        index === cropTarget.index ? { ...image, dataUrl, preview: dataUrl } : image
      ));
    }
    setCropTarget(null);
  };

  const handleGalleryFiles = (files) => {
    let errorMessage = "";
    const validFiles = [];

    for (const file of files) {
      const error = validateImage(file);

      if (error) {
        errorMessage = error;
      } else {
        validFiles.push(file);
      }
    }

    setGallery((previous) => {
      const availableSlots = MAX_GALLERY_IMAGES - previous.length;

      if (validFiles.length > availableSlots) {
        errorMessage = `You can upload a maximum of ${MAX_GALLERY_IMAGES} gallery images.`;
      }

      return [
        ...previous,
        ...validFiles.slice(0, availableSlots).map((file) => {
          const originalPreview = URL.createObjectURL(file);
          return { file, preview: originalPreview, originalPreview };
        }),
      ];
    });

    setErrors((previous) => ({
      ...previous,
      gallery: errorMessage,
    }));
  };

  const removeMainImage = () => {
    setMainImage((previous) => {
      new Set([previous?.preview, previous?.originalPreview]).forEach((url) => { if (url?.startsWith("blob:")) URL.revokeObjectURL(url); });
      return null;
    });

    setErrors((previous) => ({ ...previous, mainImage: "" }));
  };

  const removeGalleryImage = (index) => {
    setGallery((previous) => {
      const image = previous[index];

      new Set([image?.preview, image?.originalPreview]).forEach((url) => { if (url?.startsWith("blob:")) URL.revokeObjectURL(url); });

      return previous.filter((_, currentIndex) => currentIndex !== index);
    });
  };

  const handleVariantChange = (index, event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      variants: previous.variants.map((variant, variantIndex) =>
        variantIndex === index
          ? { ...variant, [name]: value }
          : variant
      ),
    }));

    setErrors((previous) => ({ ...previous, variants: "" }));
  };

  const addVariant = () => {
    setForm((previous) => ({
      ...previous,
      variants: [
        ...previous.variants,
        { size: "", color: "", weight: "", sku: "", price: "", stock: "" },
      ],
    }));
  };

  const removeVariant = (index) => {
    setForm((previous) => ({
      ...previous,
      variants: previous.variants.filter(
        (_, currentIndex) => currentIndex !== index
      ),
    }));
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!form.name.trim()) {
      nextErrors.name = "Product name is required.";
    }

    if (!form.sku.trim()) {
      nextErrors.sku = "SKU / Product Code is required.";
    }

    if (!form.category) {
      nextErrors.category = "Please select a category.";
    }

    if (form.mrp === "" || Number(form.mrp) <= 0) {
      nextErrors.mrp = "MRP must be greater than zero.";
    }

    if (form.sellingPrice === "" || Number(form.sellingPrice) <= 0) {
      nextErrors.sellingPrice = "Selling price must be greater than zero.";
    }

    if (
      form.mrp !== "" &&
      form.sellingPrice !== "" &&
      Number(form.sellingPrice) > Number(form.mrp)
    ) {
      nextErrors.sellingPrice = "Selling price cannot exceed MRP.";
    }

    if (form.purchaseCost !== "" && Number(form.purchaseCost) < 0) {
      nextErrors.purchaseCost = "Purchase cost cannot be negative.";
    }

    if (
      form.stockQuantity === "" ||
      !Number.isInteger(Number(form.stockQuantity)) ||
      Number(form.stockQuantity) < 0
    ) {
      nextErrors.stockQuantity = "Enter a valid stock quantity.";
    }

    if (
      form.lowStockQuantity !== "" &&
      (!Number.isInteger(Number(form.lowStockQuantity)) ||
        Number(form.lowStockQuantity) < 0)
    ) {
      nextErrors.lowStockQuantity = "Enter a valid low-stock quantity.";
    }

    if (
      form.offerStartDate &&
      form.offerEndDate &&
      form.offerEndDate < form.offerStartDate
    ) {
      nextErrors.offerEndDate =
        "Offer end date must be on or after the start date.";
    }

    if (form.hasVariants) {
      const invalidVariant = form.variants.some(
        (variant) =>
          !variant.sku.trim() ||
          variant.price === "" ||
          Number(variant.price) < 0 ||
          variant.stock === "" ||
          !Number.isInteger(Number(variant.stock)) ||
          Number(variant.stock) < 0
      );

      if (invalidVariant) {
        nextErrors.variants =
          "Each variant needs an SKU, valid price, and stock quantity.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleReset = () => {
    if (
      !window.confirm("Are you sure you want to reset all product fields?")
    ) {
      return;
    }

    new Set([mainImage?.preview, mainImage?.originalPreview, ...gallery.flatMap((image) => [image.preview, image.originalPreview])]).forEach((url) => {
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    });

    setForm({
      ...initialForm,
      variants: initialForm.variants.map((variant) => ({ ...variant })),
    });

    setErrors({});
    setMainImage(null);
    setGallery([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isSaving) return;

    if (!validateForm()) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setIsSaving(true);

    try {
      clearPreloadedCatalogDataOnce();
      const savedProducts = JSON.parse(
        localStorage.getItem("herbsGreenProducts") || "[]"
      );

      if (!Array.isArray(savedProducts)) {
        throw new Error("Saved product data is invalid.");
      }

      const duplicateSku = savedProducts.some(
        (product) =>
          product.sku?.trim().toLowerCase() === form.sku.trim().toLowerCase() &&
          product.id !== (editProduct?.id || form.id)
      );

      if (duplicateSku) {
        setErrors((previous) => ({
          ...previous,
          sku: "This SKU already exists. Please use a different SKU.",
        }));

        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // Upload only newly selected/edited images. Existing hosted URLs remain unchanged.
      // Legacy data URLs are migrated to R2 automatically when the product is next saved.
      const mainImageData = await uploadProductImageIfNeeded(mainImage, "product-main.jpg");
      const galleryData = await Promise.all(
        gallery.map((image, index) => uploadProductImageIfNeeded(image, `product-gallery-${index + 1}.jpg`))
      );

      const productData = {
        ...form,
        id: isEdit && (editProduct?.id || form.id) ? (editProduct?.id || form.id) : createId(),
        name: form.name.trim(),
        sku: form.sku.trim(),
        slug: form.slug.trim() || createSlug(form.name),
        tags: typeof form.tags === "string"
          ? form.tags.split(",").map((tag) => tag.trim()).filter(Boolean)
          : Array.isArray(form.tags) ? form.tags : [],
        relatedProducts: typeof form.relatedProducts === "string"
          ? form.relatedProducts.split(",").map((item) => item.trim()).filter(Boolean)
          : Array.isArray(form.relatedProducts) ? form.relatedProducts : [],
        mrp: Number(form.mrp),
        sellingPrice: Number(form.sellingPrice),
        purchaseCost:
          form.purchaseCost === "" ? "" : Number(form.purchaseCost),
        taxRate: Number(form.taxRate || 0),
        discountValue: Number(form.discountValue || 0),
        stockQuantity: Number(form.stockQuantity),
        lowStockQuantity: Number(form.lowStockQuantity || 0),
        displayOrder: Number(form.displayOrder || 0),
        mainImage: mainImageData,
        gallery: galleryData.filter(Boolean),
        variants: form.hasVariants
          ? form.variants.map((variant) => ({
              ...variant,
              price: Number(variant.price),
              stock: Number(variant.stock),
            }))
          : [],
        updatedAt: new Date().toISOString(),
        createdAt: isEdit ? (editProduct?.createdAt || new Date().toISOString()) : new Date().toISOString(),
      };

      let nextProducts;
      if (isEdit) {
        nextProducts = savedProducts.map((p) => p.id === productData.id ? productData : p);
        if (!savedProducts.some((p) => p.id === productData.id)) {
          nextProducts.push(productData);
        }
      } else {
        nextProducts = [...savedProducts, productData];
      }

      localStorage.setItem("herbsGreenProducts", JSON.stringify(nextProducts));

      // Also sync inventory warehouse records
      try {
        const rawInv = localStorage.getItem("herbsGreenInventory");
        if (rawInv) {
          const inv = JSON.parse(rawInv);
          const rawWh = localStorage.getItem("herbsGreenWarehouses");
          const whs = rawWh ? JSON.parse(rawWh) : [];
          const wh = whs.find((w) => w.country.toLowerCase() === String(productData.warehouse || "India").toLowerCase()) || whs[0];
          if (wh) {
            const existingStock = inv.find((item) => String(item.productId) === String(productData.id));
            if (existingStock) {
              existingStock.quantity = productData.stockQuantity;
              existingStock.warehouseId = wh.id;
              existingStock.updatedAt = new Date().toISOString();
            } else {
              inv.push({
                id: `stock-${Date.now().toString(36)}`,
                productId: String(productData.id),
                warehouseId: wh.id,
                quantity: productData.stockQuantity,
                reserved: 0,
                updatedAt: new Date().toISOString(),
              });
            }
            localStorage.setItem("herbsGreenInventory", JSON.stringify(inv));
          }
        }
      } catch (err) {
        console.error("Inventory sync error:", err);
      }

      alert(isEdit ? "Product updated successfully!" : "Product added successfully!");
      navigate("/products");
    } catch (error) {
      console.error("Error saving product:", error);

      setErrors((previous) => ({
        ...previous,
        form:
          "Could not save the product. Try using smaller images or removing some gallery images.",
      }));

      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-6xl">
        {/* Page Heading */}
        <div className="mb-6">
          <button
            type="button"
            onClick={() => navigate("/products")}
            className="mb-4 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-green-700"
          >
            <ArrowLeft size={16} />
            Back to Products
          </button>

          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            Add New Product
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Manage product details displayed on your website.
          </p>

          <div className="mt-4 inline-flex rounded-lg border border-green-100 bg-green-50 px-4 py-2 text-sm font-medium text-green-800">
            New Product
          </div>
        </div>

        {errors.form && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errors.form}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* 1. Basic Information */}
          <Section
            number="1"
            title="Basic Information"
            description="Enter the product identity and description."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field
                label="Product Name"
                name="name"
                value={form.name}
                onChange={handleChange}
                error={errors.name}
                placeholder="e.g. Organic Herbal Oil"
                required
              />

              <Field
                label="SKU / Product Code"
                name="sku"
                value={form.sku}
                onChange={handleChange}
                error={errors.sku}
                placeholder="HG-HO-001"
                required
              />

              <Field
                label="Brand"
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="Brand name"
              />

              <SelectField
                label="Category"
                name="category"
                value={form.category}
                onChange={handleChange}
                required
                options={[
                  { value: "Herbal Powders", label: "Herbal Powders" },
                  { value: "Herbal Oils", label: "Herbal Oils" },
                  { value: "Herbal Supplements", label: "Herbal Supplements" },
                  { value: "Organic Foods", label: "Organic Foods" },
                  { value: "Natural Skincare", label: "Natural Skincare" },
                  { value: "Herbal Teas", label: "Herbal Teas" },
                  { value: "Personal Care", label: "Personal Care" },
                  { value: "Other", label: "Other" },
                ]}
              />

              <Field
                label="Subcategory"
                name="subcategory"
                value={form.subcategory}
                onChange={handleChange}
                placeholder="Subcategory"
              />

              <Field
                label="Product Tags"
                name="tags"
                value={form.tags}
                onChange={handleChange}
                placeholder="organic, natural, herbal"
              />

              <div className="md:col-span-2">
                <p className="-mt-3 text-xs text-gray-500">
                  Separate tags with commas.
                </p>
              </div>

              <div className="md:col-span-2">
                <TextAreaField
                  label="Short Description"
                  name="shortDescription"
                  value={form.shortDescription}
                  onChange={handleChange}
                  placeholder="A short product summary"
                  rows={2}
                />
              </div>

              <div className="md:col-span-2">
                <TextAreaField
                  label="Full Description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe your product in detail..."
                  rows={5}
                />
              </div>
            </div>
          </Section>

          {/* 2. Product Images & Media: side-by-side upload areas */}
          <Section
            number="2"
            title="Product Images & Media"
            description="Drag and drop images here or click to browse. Maximum 5 MB per image."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Left: Main Product Image */}
              <div className="min-w-0">
                <label className={labelClass}>Main Product Image</label>

                {mainImage ? (
                  <div className="relative flex min-h-60 items-center justify-center rounded-xl border border-gray-200 p-4">
                    <img
                      src={mainImage.preview}
                      alt="Main product preview"
                      className="max-h-56 max-w-full rounded-lg object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setCropTarget({ type: "main", src: mainImage.preview, originalSrc: mainImage.originalPreview || mainImage.preview })}
                      className="absolute bottom-2 left-2 rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800"
                    >
                      Crop / Zoom
                    </button>

                    <button
                      type="button"
                      onClick={removeMainImage}
                      className="absolute right-2 top-2 rounded-full bg-red-600 p-2 text-white hover:bg-red-700"
                      aria-label="Remove main image"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <ImageDropZone
                    title="Drag and drop your image here"
                    subtitle="or click to browse files"
                    onFiles={handleMainImageFiles}
                  />
                )}

                {errors.mainImage && (
                  <p className="mt-2 text-sm text-red-600">
                    {errors.mainImage}
                  </p>
                )}
              </div>

              {/* Right: Additional Images */}
              <div className="min-w-0">
                <label className={labelClass}>
                  Additional Images ({gallery.length}/8)
                </label>

                {gallery.length < MAX_GALLERY_IMAGES && (
                  <ImageDropZone
                    title="Drag and drop gallery images"
                    subtitle="or click to select multiple images"
                    multiple
                    onFiles={handleGalleryFiles}
                  />
                )}

                {gallery.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {gallery.map((image, index) => (
                      <div
                        key={image.preview}
                        className="relative min-w-0 rounded-lg border border-gray-200 p-1.5"
                      >
                        <img
                          src={image.preview}
                          alt={`Gallery image ${index + 1}`}
                          className="h-20 w-full rounded-md object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setCropTarget({ type: "gallery", index, src: image.preview, originalSrc: image.originalPreview || image.preview })}
                          className="mt-1 w-full rounded bg-green-700 px-1 py-1 text-[10px] font-semibold text-white hover:bg-green-800"
                        >
                          Crop
                        </button>

                        <button
                          type="button"
                          onClick={() => removeGalleryImage(index)}
                          className="absolute right-1 top-1 rounded-full bg-red-600 p-1 text-white hover:bg-red-700"
                          aria-label={`Remove gallery image ${index + 1}`}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {errors.gallery && (
                  <p className="mt-2 text-sm text-red-600">
                    {errors.gallery}
                  </p>
                )}
              </div>
            </div>

            {/* Alt text below both upload areas */}
            <div className="mt-1">
              <Field
                label="Image Alt Text"
                name="imageAltText"
                value={form.imageAltText}
                onChange={handleChange}
                placeholder="Describe the main product image"
              />
            </div>
          </Section>

          {/* 3. Pricing & Offers */}
          <Section
            number="3"
            title="Pricing & Offers"
            description="Configure selling price, tax and promotional discounts."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              <Field
                label="MRP / Original Price"
                name="mrp"
                type="number"
                min="0.01"
                step="0.01"
                value={form.mrp}
                onChange={handleChange}
                error={errors.mrp}
                placeholder="0.00"
                required
              />

              <Field
                label="Selling Price"
                name="sellingPrice"
                type="number"
                min="0.01"
                step="0.01"
                value={form.sellingPrice}
                onChange={handleChange}
                error={errors.sellingPrice}
                placeholder="0.00"
                required
              />

              <Field
                label="Purchase Cost (Admin Only)"
                name="purchaseCost"
                type="number"
                min="0"
                step="0.01"
                value={form.purchaseCost}
                onChange={handleChange}
                error={errors.purchaseCost}
                placeholder="0.00"
              />

              <SelectField
                label="Currency"
                name="currency"
                value={form.currency}
                onChange={handleChange}
                required
                options={[
                  { value: "INR", label: "INR - Indian Rupee" },
                  { value: "MYR", label: "MYR - Malaysian Ringgit" },
                  { value: "USD", label: "USD - US Dollar" },
                  { value: "SGD", label: "SGD - Singapore Dollar" },
                  { value: "LKR", label: "LKR - Sri Lankan Rupee" },
                  { value: "EUR", label: "EUR - Euro" },
                ]}
              />

              <Field
                label="Tax / GST Rate (%)"
                name="taxRate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.taxRate}
                onChange={handleChange}
                placeholder="0"
              />

              <SelectField
                label="Discount Type"
                name="discountType"
                value={form.discountType}
                onChange={handleChange}
                options={[
                  { value: "percentage", label: "Percentage (%)" },
                  { value: "fixed", label: "Fixed Amount" },
                ]}
              />

              <Field
                label="Discount Value"
                name="discountValue"
                type="number"
                min="0"
                step="0.01"
                value={form.discountValue}
                onChange={handleChange}
                placeholder="0"
              />

              <Field
                label="Offer Start Date"
                name="offerStartDate"
                type="date"
                value={form.offerStartDate}
                onChange={handleChange}
              />

              <Field
                label="Offer End Date"
                name="offerEndDate"
                type="date"
                value={form.offerEndDate}
                onChange={handleChange}
                error={errors.offerEndDate}
              />
            </div>
          </Section>

          {/* 4. Inventory & Stock */}
          <Section
            number="4"
            title="Inventory & Stock"
            description="Manage availability and warehouse allocation."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field
                label="Initial Stock Quantity"
                name="stockQuantity"
                type="number"
                min="0"
                step="1"
                value={form.stockQuantity}
                onChange={handleChange}
                error={errors.stockQuantity}
                required
              />

              <Field
                label="Low Stock Alert Quantity"
                name="lowStockQuantity"
                type="number"
                min="0"
                step="1"
                value={form.lowStockQuantity}
                onChange={handleChange}
                error={errors.lowStockQuantity}
              />

              <Field
                label="Warehouse"
                name="warehouse"
                value={form.warehouse}
                onChange={handleChange}
                placeholder="e.g. India Warehouse"
              />

              <ToggleField
                label="Allow backorders"
                name="allowBackorders"
                checked={form.allowBackorders}
                onChange={handleChange}
              />
            </div>
          </Section>

          {/* 5. Product Variants */}
          <Section
            number="5"
            title="Product Variants"
            description="For products with multiple sizes, colours or packaging options."
          >
            <ToggleField
              label="This product has variants"
              name="hasVariants"
              checked={form.hasVariants}
              onChange={handleChange}
            />

            {form.hasVariants && (
              <div className="space-y-4">
                {form.variants.map((variant, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-gray-200 p-4"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="font-semibold text-gray-800">
                        Variant {index + 1}
                      </h3>

                      {form.variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeVariant(index)}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          aria-label={`Remove variant ${index + 1}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        ["size", "Size"],
                        ["color", "Colour"],
                        ["weight", "Weight / Volume"],
                        ["sku", "Variant SKU"],
                        ["price", "Variant Price"],
                        ["stock", "Variant Stock"],
                      ].map(([name, label]) => (
                        <div key={name}>
                          <label className={labelClass}>{label}</label>

                          <input
                            name={name}
                            value={variant[name]}
                            onChange={(event) =>
                              handleVariantChange(index, event)
                            }
                            type={
                              name === "price" || name === "stock"
                                ? "number"
                                : "text"
                            }
                            min={
                              name === "price" || name === "stock"
                                ? "0"
                                : undefined
                            }
                            step={name === "price" ? "0.01" : "1"}
                            placeholder={label}
                            className={inputClass}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {errors.variants && (
                  <p className="text-sm text-red-600">{errors.variants}</p>
                )}

                <button
                  type="button"
                  onClick={addVariant}
                  className="inline-flex items-center gap-2 rounded-lg border border-green-700 px-4 py-2.5 text-sm font-medium text-green-700 hover:bg-green-50"
                >
                  <Plus size={16} />
                  Add Variant
                </button>
              </div>
            )}
          </Section>

          {/* 6. Product Specifications */}
          <Section
            number="6"
            title="Product Specifications"
            description="Enter technical or category-specific details."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <TextAreaField
                  label="Material / Ingredients"
                  name="material"
                  value={form.material}
                  onChange={handleChange}
                  placeholder="Ingredients or materials"
                />
              </div>

              <div className="md:col-span-2">
                <TextAreaField
                  label="Custom Attributes"
                  name="customAttributes"
                  value={form.customAttributes}
                  onChange={handleChange}
                  placeholder="Other product specifications"
                />
              </div>

              <Field
                label="Dimensions"
                name="dimensions"
                value={form.dimensions}
                onChange={handleChange}
                placeholder="e.g. 10 x 5 x 5 cm"
              />

              <Field
                label="Net Weight / Volume"
                name="netWeight"
                value={form.netWeight}
                onChange={handleChange}
                placeholder="e.g. 250 ml"
              />

              <Field
                label="Manufacturer"
                name="manufacturer"
                value={form.manufacturer}
                onChange={handleChange}
                placeholder="Manufacturer name"
              />

              <Field
                label="Country of Origin"
                name="countryOfOrigin"
                value={form.countryOfOrigin}
                onChange={handleChange}
                placeholder="e.g. India"
              />

              <Field
                label="Expiry Date"
                name="expiryDate"
                type="date"
                value={form.expiryDate}
                onChange={handleChange}
              />

              <Field
                label="Warranty Period"
                name="warranty"
                value={form.warranty}
                onChange={handleChange}
                placeholder="e.g. 1 year"
              />
            </div>
          </Section>

          {/* 7. Shipping Details */}
          <Section
            number="7"
            title="Shipping Details"
            description="Package details used for shipping calculations."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              <Field
                label="Shipping Weight"
                name="shippingWeight"
                type="number"
                min="0"
                step="0.001"
                value={form.shippingWeight}
                onChange={handleChange}
                placeholder="Weight in kg"
              />

              <Field
                label="Length (cm)"
                name="length"
                type="number"
                min="0"
                step="0.01"
                value={form.length}
                onChange={handleChange}
                placeholder="Length"
              />

              <Field
                label="Width (cm)"
                name="width"
                type="number"
                min="0"
                step="0.01"
                value={form.width}
                onChange={handleChange}
                placeholder="Width"
              />

              <Field
                label="Height (cm)"
                name="height"
                type="number"
                min="0"
                step="0.01"
                value={form.height}
                onChange={handleChange}
                placeholder="Height"
              />

              <SelectField
                label="Shipping Class"
                name="shippingClass"
                value={form.shippingClass}
                onChange={handleChange}
                options={[
                  { value: "standard", label: "Standard" },
                  { value: "fragile", label: "Fragile" },
                  { value: "heavy", label: "Heavy" },
                  { value: "perishable", label: "Perishable" },
                ]}
              />

              <Field
                label="Estimated Delivery"
                name="deliveryInfo"
                value={form.deliveryInfo}
                onChange={handleChange}
                placeholder="e.g. 3–5 business days"
              />

              <div className="md:col-span-2 lg:col-span-3">
                <ToggleField
                  label="Free shipping"
                  name="freeShipping"
                  checked={form.freeShipping}
                  onChange={handleChange}
                />
              </div>
            </div>
          </Section>

          {/* 8. Website Display Settings */}
          <Section
            number="8"
            title="Website Display Settings"
            description="Control how the product appears on the storefront."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <SelectField
                label="Product Visibility"
                name="visibility"
                value={form.visibility}
                onChange={handleChange}
                options={[
                  { value: "public", label: "Public" },
                  { value: "private", label: "Private" },
                ]}
              />

              <Field
                label="Display Order"
                name="displayOrder"
                type="number"
                min="0"
                step="1"
                value={form.displayOrder}
                onChange={handleChange}
                placeholder="0"
              />

              <div className="md:col-span-2">
                <Field
                  label="Related Product IDs"
                  name="relatedProducts"
                  value={form.relatedProducts}
                  onChange={handleChange}
                  placeholder="e.g. 12, 15, 18"
                />

                <p className="mt-1 text-xs text-gray-500">
                  Separate related product IDs with commas.
                </p>
              </div>

              <Field
                label="Publish Date"
                name="publishDate"
                type="datetime-local"
                value={form.publishDate}
                onChange={handleChange}
              />

              <div className="flex flex-col gap-3">
                <ToggleField
                  label="Featured product"
                  name="featured"
                  checked={form.featured}
                  onChange={handleChange}
                />

                <ToggleField
                  label="Show on homepage"
                  name="showOnHomepage"
                  checked={form.showOnHomepage}
                  onChange={handleChange}
                />
              </div>
            </div>
          </Section>

          {/* 9. SEO Settings */}
          <Section
            number="9"
            title="SEO Settings"
            description="Improve how the product page appears in search engines."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field
                label="URL Slug"
                name="slug"
                value={form.slug}
                onChange={handleChange}
                placeholder="organic-herbal-oil"
              />

              <Field
                label="SEO Title"
                name="seoTitle"
                value={form.seoTitle}
                onChange={handleChange}
                placeholder="Product title for search engines"
              />

              <div className="md:col-span-2">
                <TextAreaField
                  label="Meta Description"
                  name="metaDescription"
                  value={form.metaDescription}
                  onChange={handleChange}
                  placeholder="Brief search engine description"
                  rows={3}
                />
              </div>

              <div className="md:col-span-2">
                <Field
                  label="SEO Keywords"
                  name="seoKeywords"
                  value={form.seoKeywords}
                  onChange={handleChange}
                  placeholder="organic oil, herbal oil"
                />
              </div>
            </div>
          </Section>

          {/* 10. Publishing */}
          <Section
            number="10"
            title="Publishing"
            description="Choose the product's initial publication status."
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <SelectField
                label="Product Status"
                name="status"
                value={form.status}
                onChange={handleChange}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
            </div>
          </Section>

          {/* Bottom Buttons */}
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-lg">
            <button
              type="button"
              onClick={handleReset}
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <RotateCcw size={16} />
              Reset Form
            </button>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                disabled={isSaving}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Preview
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save size={17} />
                {isSaving ? "Saving Product..." : "Save Product"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {showPreview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-5" onClick={() => setShowPreview(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="product-preview-title" className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-white p-5 sm:px-6">
              <div>
                <h2 id="product-preview-title" className="text-xl font-bold text-gray-900">Full Product Preview</h2>
                <p className="mt-1 text-sm text-gray-500">Review all entered product details before saving.</p>
              </div>
              <button type="button" onClick={() => setShowPreview(false)} aria-label="Close preview" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={20} /></button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
                <div className="space-y-3">
                  {mainImage?.preview ? <img src={mainImage.preview} alt={form.imageAltText || form.name || "Product preview"} className="max-h-72 w-full rounded-lg border border-gray-200 bg-gray-50 object-contain" /> : <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-gray-300 text-sm text-gray-400">No product image</div>}
                  {gallery.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-sm font-semibold text-gray-800">Gallery images ({gallery.length})</h4>
                      <div className="grid grid-cols-3 gap-2">
                        {gallery.map((image, index) => <img key={image.preview || index} src={image.preview} alt={`Product gallery ${index + 1}`} className="h-20 w-full rounded-md border border-gray-200 bg-gray-50 object-contain" />)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="break-words text-2xl font-semibold text-gray-900">{form.name || "Untitled product"}</h3>
                  <p className="mt-1 text-sm text-gray-500">{form.brand || "No brand"}{form.category ? ` · ${form.category}` : ""}{form.subcategory ? ` · ${form.subcategory}` : ""}</p>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-gray-700">{form.shortDescription || form.description || "No description added yet."}</p>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {[
                      ["Selling Price", form.sellingPrice ? `${form.currency || "INR"} ${form.sellingPrice}` : "Not set"],
                      ["MRP", form.mrp ? `${form.currency || "INR"} ${form.mrp}` : "Not set"],
                      ["Stock", form.stockQuantity || "0"],
                      ["SKU", form.sku || "Not set"],
                      ["Status", form.status || "draft"],
                      ["Visibility", form.visibility || "Not set"],
                    ].map(([label, value]) => <div key={label} className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 break-words font-semibold capitalize text-gray-900">{value}</p></div>)}
                  </div>
                </div>
              </div>

              <div className="mt-7 space-y-6">
                {[
                  { title: "Basic Information", keys: ["name", "sku", "brand", "category", "subcategory", "tags", "shortDescription", "description", "status"] },
                  { title: "Pricing & Offers", keys: ["mrp", "sellingPrice", "purchaseCost", "currency", "taxRate", "discountType", "discountValue", "offerStartDate", "offerEndDate"] },
                  { title: "Inventory & Warehouse", keys: ["stockQuantity", "lowStockQuantity", "warehouse", "allowBackorders"] },
                  { title: "Product Attributes", keys: ["material", "customAttributes", "dimensions", "netWeight", "manufacturer", "countryOfOrigin", "expiryDate", "warranty"] },
                  { title: "Shipping", keys: ["shippingWeight", "length", "width", "height", "shippingClass", "deliveryInfo", "freeShipping"] },
                  { title: "Store Display", keys: ["visibility", "displayOrder", "relatedProducts", "publishDate", "featured", "showOnHomepage"] },
                  { title: "SEO & Images", keys: ["slug", "seoTitle", "metaDescription", "seoKeywords", "imageAltText"] },
                ].map((group) => (
                  <section key={group.title} className="overflow-hidden rounded-lg border border-gray-200">
                    <h4 className="border-b border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-900">{group.title}</h4>
                    <dl className="grid gap-x-6 sm:grid-cols-2">
                      {group.keys.map((key) => {
                        const rawValue = form[key];
                        const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
                        const value = typeof rawValue === "boolean" ? (rawValue ? "Yes" : "No") : (rawValue === "" || rawValue == null ? "Not set" : String(rawValue));
                        return <div key={key} className="min-w-0 border-b border-gray-100 px-4 py-3 last:border-b-0"><dt className="text-xs font-medium text-gray-500">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-900">{value}</dd></div>;
                      })}
                    </dl>
                  </section>
                ))}

                <section className="overflow-hidden rounded-lg border border-gray-200">
                  <h4 className="border-b border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-900">Variants</h4>
                  <div className="p-4">
                    <p className="mb-3 text-sm text-gray-700">Variants enabled: <strong>{form.hasVariants ? "Yes" : "No"}</strong></p>
                    {form.variants?.length ? <div className="space-y-3">{form.variants.map((variant, index) => <div key={index} className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-3">{[["Size", variant.size], ["Color", variant.color], ["Weight", variant.weight], ["SKU", variant.sku], ["Price", variant.price], ["Stock", variant.stock]].map(([label, value]) => <div key={label}><p className="text-xs text-gray-500">{label}</p><p className="mt-1 break-words text-sm text-gray-900">{value || "Not set"}</p></div>)}</div>)}</div> : <p className="text-sm text-gray-500">No variants added.</p>}
                  </div>
                </section>
              </div>
            </div>

            <div className="flex shrink-0 justify-end gap-3 border-t border-gray-200 bg-white p-4 sm:px-6">
              <button type="button" onClick={() => setShowPreview(false)} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">Back to editing</button>
              <button type="button" onClick={() => { setShowPreview(false); document.querySelector("form")?.requestSubmit(); }} disabled={isSaving} className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60">Save Product</button>
            </div>
          </section>
        </div>
      )}

      {cropTarget && (
        <CropEditor
          src={cropTarget.src}
          originalSrc={cropTarget.originalSrc}
          onClose={() => setCropTarget(null)}
          onSave={saveCroppedImage}
        />
      )}
    </div>
  );
}
