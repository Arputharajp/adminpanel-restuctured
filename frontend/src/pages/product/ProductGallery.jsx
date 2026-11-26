import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Image as ImageIcon,
  Images,
  Video,
  Film,
  Search,
  Filter,
  Eye,
  ExternalLink,
  Copy,
  Check,
  Plus,
  Play,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  X,
  Package,
  Sparkles,
  Layers,
  LayoutGrid,
  CreditCard,
  Tag,
  Clock,
  ArrowRight,
  RefreshCw,
  FolderOpen,
  Edit,
  Database,
  FileText,
} from "lucide-react";
import SecureDocumentViewerModal from "../../components/SecureDocumentViewerModal";
import { getDisplayFileName, getPrivateDocViewUrl } from "../../helper";

const STORAGE_KEY = "herbsGreenProducts";

function isDirectVideo(url) {
  if (!url || typeof url !== "string") return false;
  return (
    /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url) ||
    /r2\.dev|r2\.cloudflarestorage/i.test(url)
  );
}

function getYouTubeEmbedUrl(url) {
  if (!url || typeof url !== "string") return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11
    ? `https://www.youtube.com/embed/${match[2]}?autoplay=1&rel=0`
    : null;
}

function isR2Url(url) {
  if (!url || typeof url !== "string") return false;
  return /r2\.dev|r2\.cloudflarestorage/i.test(url);
}

function getImageUrl(url, dateStr) {
  if (!url || typeof url !== "string") return "";
  if (url.startsWith("blob:") || url.startsWith("data:")) return url;
  if (dateStr) {
    const t = new Date(dateStr).getTime();
    if (!isNaN(t)) {
      const sep = url.includes("?") ? "&" : "?";
      return `${url}${sep}t=${t}`;
    }
  }
  return url;
}

export default function ProductGallery() {
  const navigate = useNavigate();

  // State
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [mediaFilter, setMediaTypeFilter] = useState("all"); // 'all' | 'videos' | 'images' | 'r2'
  const [viewMode, setViewMode] = useState("cards"); // 'cards' | 'grid'
  const [activeMediaMap, setActiveMediaMap] = useState({}); // productId -> { type: 'main'|'video'|'gallery', index: number }
  const [copiedUrl, setCopiedUrl] = useState("");
  const [lightbox, setLightbox] = useState({
    isOpen: false,
    items: [],
    currentIndex: 0,
    productName: "",
    productSku: "",
    product: null,
  });
  const [viewingDoc, setViewingDoc] = useState(null);

  // Load products from localStorage
  const loadProducts = useCallback(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setProducts(Array.isArray(parsed) ? parsed : []);
      } else {
        setProducts([]);
      }
    } catch (e) {
      console.error("Failed to load products from storage:", e);
      setProducts([]);
    }
  }, []);

  useEffect(() => {
    loadProducts();

    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        loadProducts();
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [loadProducts]);

  // Handle Copying Media Link
  const handleCopyLink = (url) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => {
      setCopiedUrl("");
    }, 2000);
  };

  // Distinct Categories
  const categories = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      if (p.category && typeof p.category === "string" && p.category.trim()) {
        set.add(p.category.trim());
      }
    });
    return Array.from(set).sort();
  }, [products]);

  // Overall Statistics
  const stats = useMemo(() => {
    let totalImages = 0;
    let totalVideos = 0;
    let totalR2 = 0;
    let productsWithVideo = 0;
    let productsWithImages = 0;

    products.forEach((p) => {
      const video = (p.video || p.videoUrl || "").trim();
      if (video) {
        totalVideos += 1;
        productsWithVideo += 1;
        if (isR2Url(video)) totalR2 += 1;
      }

      let imgCount = 0;
      if (p.mainImage) {
        imgCount += 1;
        if (isR2Url(p.mainImage)) totalR2 += 1;
      }
      if (Array.isArray(p.gallery)) {
        imgCount += p.gallery.length;
        p.gallery.forEach((g) => {
          if (isR2Url(g)) totalR2 += 1;
        });
      }

      totalImages += imgCount;
      if (imgCount > 0) productsWithImages += 1;
    });

    return {
      totalProducts: products.length,
      totalMedia: totalImages + totalVideos,
      totalImages,
      totalVideos,
      totalR2,
      productsWithVideo,
      productsWithImages,
    };
  }, [products]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const q = search.trim().toLowerCase();

      // Search match
      const nameMatch = (product.name || "").toLowerCase().includes(q);
      const skuMatch = (product.sku || "").toLowerCase().includes(q);
      const brandMatch = (product.brand || "").toLowerCase().includes(q);
      const tagMatch = Array.isArray(product.tags)
        ? product.tags.some((t) => t.toLowerCase().includes(q))
        : (product.tags || "").toLowerCase().includes(q);

      const matchesSearch = !q || nameMatch || skuMatch || brandMatch || tagMatch;

      // Category match
      const matchesCategory =
        selectedCategory === "all" ||
        String(product.category || "").trim().toLowerCase() === selectedCategory.toLowerCase();

      // Media type match
      const hasVideo = Boolean((product.video || product.videoUrl || "").trim());
      const hasImage = Boolean(product.mainImage || (Array.isArray(product.gallery) && product.gallery.length > 0));

      const hasR2 =
        isR2Url(product.video || product.videoUrl) ||
        isR2Url(product.mainImage) ||
        (Array.isArray(product.gallery) && product.gallery.some(isR2Url));

      let matchesMedia = true;
      if (mediaFilter === "videos") {
        matchesMedia = hasVideo;
      } else if (mediaFilter === "images") {
        matchesMedia = hasImage;
      } else if (mediaFilter === "r2") {
        matchesMedia = hasR2;
      }

      return matchesSearch && matchesCategory && matchesMedia;
    });
  }, [products, search, selectedCategory, mediaFilter]);

  // Flattened media list for the "Asset Grid" view
  const allMediaAssets = useMemo(() => {
    const assets = [];

    filteredProducts.forEach((product) => {
      const video = (product.video || product.videoUrl || "").trim();
      if (video && (mediaFilter === "all" || mediaFilter === "videos" || (mediaFilter === "r2" && isR2Url(video)))) {
        assets.push({
          id: `${product.id}-video`,
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          product,
          type: "video",
          url: video,
          title: "Product Video",
          isR2: isR2Url(video),
        });
      }

      if (product.mainImage && (mediaFilter === "all" || mediaFilter === "images" || (mediaFilter === "r2" && isR2Url(product.mainImage)))) {
        assets.push({
          id: `${product.id}-main`,
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          product,
          type: "image",
          url: product.mainImage,
          title: "Main Showcase",
          altText: product.imageAltText || product.name,
          isR2: isR2Url(product.mainImage),
        });
      }

      if (Array.isArray(product.gallery)) {
        product.gallery.forEach((imgUrl, idx) => {
          if (imgUrl && (mediaFilter === "all" || mediaFilter === "images" || (mediaFilter === "r2" && isR2Url(imgUrl)))) {
            assets.push({
              id: `${product.id}-gallery-${idx}`,
              productId: product.id,
              productName: product.name,
              productSku: product.sku,
              product,
              type: "image",
              url: imgUrl,
              title: `Gallery #${idx + 1}`,
              altText: `${product.name} Gallery ${idx + 1}`,
              isR2: isR2Url(imgUrl),
            });
          }
        });
      }
    });

    return assets;
  }, [filteredProducts, mediaFilter]);

  // Lightbox handlers
  const openProductLightbox = (product, initialIndex = 0) => {
    const items = [];
    const video = (product.video || product.videoUrl || "").trim();
    if (video) {
      items.push({
        type: "video",
        url: video,
        title: `${product.name} - Video`,
        isR2: isR2Url(video),
      });
    }
    if (product.mainImage) {
      items.push({
        type: "image",
        url: product.mainImage,
        title: `${product.name} - Main Image`,
        alt: product.imageAltText || product.name,
        isR2: isR2Url(product.mainImage),
      });
    }
    if (Array.isArray(product.gallery)) {
      product.gallery.forEach((g, i) => {
        if (g) {
          items.push({
            type: "image",
            url: g,
            title: `${product.name} - Gallery ${i + 1}`,
            alt: `${product.name} Gallery Image ${i + 1}`,
            isR2: isR2Url(g),
          });
        }
      });
    }

    if (items.length === 0) return;

    setLightbox({
      isOpen: true,
      items,
      currentIndex: Math.min(initialIndex, items.length - 1),
      productName: product.name,
      productSku: product.sku,
      product,
    });
  };

  const openAssetLightbox = (assetIndex) => {
    const items = allMediaAssets.map((asset) => ({
      type: asset.type,
      url: asset.url,
      title: `${asset.productName} - ${asset.title}`,
      alt: asset.altText || asset.productName,
      isR2: asset.isR2,
      productName: asset.productName,
      productSku: asset.productSku,
      product: asset.product,
    }));

    setLightbox({
      isOpen: true,
      items,
      currentIndex: assetIndex,
      productName: allMediaAssets[assetIndex]?.productName || "",
      productSku: allMediaAssets[assetIndex]?.productSku || "",
      product: allMediaAssets[assetIndex]?.product || null,
    });
  };

  const closeLightbox = () => {
    setLightbox((prev) => ({ ...prev, isOpen: false }));
  };

  const nextLightbox = () => {
    setLightbox((prev) => ({
      ...prev,
      currentIndex: (prev.currentIndex + 1) % prev.items.length,
    }));
  };

  const prevLightbox = () => {
    setLightbox((prev) => ({
      ...prev,
      currentIndex: (prev.currentIndex - 1 + prev.items.length) % prev.items.length,
    }));
  };

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!lightbox.isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setLightbox((prev) => ({ ...prev, isOpen: false }));
      } else if (e.key === "ArrowRight") {
        setLightbox((prev) => ({
          ...prev,
          currentIndex: prev.items.length ? (prev.currentIndex + 1) % prev.items.length : 0,
        }));
      } else if (e.key === "ArrowLeft") {
        setLightbox((prev) => ({
          ...prev,
          currentIndex: prev.items.length ? (prev.currentIndex - 1 + prev.items.length) % prev.items.length : 0,
        }));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightbox.isOpen]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-green-600 to-emerald-700 text-white shadow-sm">
              <Images size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                Product Gallery &amp; Media Showcase
              </h1>
              <p className="text-sm text-gray-500">
                Showcase, inspect and playback high-res images, gallery shots and product videos.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadProducts}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition"
            title="Reload products from storage"
          >
            <RefreshCw size={14} className="text-gray-500" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/products")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition"
          >
            <Package size={15} className="text-gray-600" />
            <span>Product Catalog</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/addproduct")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 shadow-sm transition"
          >
            <Plus size={15} />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* 2. Top Stats Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Total Media</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-50 text-green-700">
              <Images size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">{stats.totalMedia}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">Across {stats.totalProducts} products</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Product Videos</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Film size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">{stats.totalVideos}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">In {stats.productsWithVideo} products</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Showcase Images</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <ImageIcon size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">{stats.totalImages}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">Main &amp; gallery angles</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Cloudflare R2</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Database size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{stats.totalR2}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">Cloud-hosted bucket assets</p>
        </div>
      </div>

      {/* 3. Search, Filter Pills & View Mode Bar */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={17} />
            <input
              type="text"
              placeholder="Search by product name, SKU, brand, tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center gap-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 outline-none focus:border-green-600"
            >
              <option value="all">All Categories ({categories.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {/* View Mode Toggle: Cards vs Asset Grid */}
            <div className="flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "cards"
                    ? "bg-white text-green-700 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <Layers size={14} />
                <span>Product Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "grid"
                    ? "bg-white text-green-700 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <LayoutGrid size={14} />
                <span>Asset Grid</span>
              </button>
            </div>
          </div>
        </div>

        {/* Media Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-100">
          <span className="text-xs text-gray-500 mr-1 flex items-center gap-1 font-medium">
            <Filter size={12} />
            <span>Filter Media:</span>
          </span>

          {[
            { id: "all", label: "All Media", count: stats.totalMedia },
            { id: "videos", label: "Videos Only", count: stats.totalVideos, icon: Film },
            { id: "images", label: "Images Only", count: stats.totalImages, icon: ImageIcon },
            { id: "r2", label: "Cloudflare R2 Bucket", count: stats.totalR2, icon: Database },
          ].map((pill) => {
            const active = mediaFilter === pill.id;
            const Icon = pill.icon;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setMediaTypeFilter(pill.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-green-700 text-white shadow-sm"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200/80"
                }`}
              >
                {Icon && <Icon size={12} />}
                <span>{pill.label}</span>
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] ${
                    active ? "bg-green-800 text-white" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}

          {(search || selectedCategory !== "all" || mediaFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedCategory("all");
                setMediaTypeFilter("all");
              }}
              className="ml-auto inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700 font-medium"
            >
              <X size={13} />
              <span>Reset filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Content Area: Cards View or Asset Grid */}
      {viewMode === "cards" ? (
        /* PRODUCT CARDS VIEW */
        filteredProducts.length === 0 ? (
          <EmptyState
            search={search}
            selectedCategory={selectedCategory}
            mediaFilter={mediaFilter}
            onReset={() => {
              setSearch("");
              setSelectedCategory("all");
              setMediaTypeFilter("all");
            }}
            onAddProduct={() => navigate("/addproduct")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const video = (product.video || product.videoUrl || "").trim();
              const hasVideo = Boolean(video);
              const gallery = Array.isArray(product.gallery) ? product.gallery : [];
              const hasGallery = gallery.length > 0;
              const hasMain = Boolean(product.mainImage);

              // Active selected media on this product card
              const currentActive = activeMediaMap[product.id] || {
                type: hasVideo && mediaFilter === "videos" ? "video" : hasMain ? "main" : hasVideo ? "video" : "main",
                index: 0,
              };

              const setActiveMedia = (type, index = 0) => {
                setActiveMediaMap((prev) => ({
                  ...prev,
                  [product.id]: { type, index },
                }));
              };

              // Determine current active URL
              let activeUrl = "";
              if (currentActive.type === "video") {
                activeUrl = video;
              } else if (currentActive.type === "main") {
                activeUrl = product.mainImage;
              } else if (currentActive.type === "gallery") {
                activeUrl = gallery[currentActive.index] || product.mainImage;
              }

              const isCurrentR2 = isR2Url(activeUrl);
              const isVideoActive = currentActive.type === "video";

              return (
                <div
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md hover:border-green-300"
                >
                  {/* Card Header: Name, SKU, Category */}
                  <div className="border-b border-gray-100 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3
                          className="font-semibold text-gray-900 truncate group-hover:text-green-700 transition"
                          title={product.name}
                        >
                          {product.name || "Untitled Product"}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                          {product.sku && (
                            <span className="font-mono text-[11px] font-medium text-gray-700 bg-gray-100 rounded px-1.5 py-0.5">
                              {product.sku}
                            </span>
                          )}
                          {product.category && (
                            <span className="rounded bg-green-50 px-1.5 py-0.5 text-[11px] font-medium text-green-700 border border-green-200/60">
                              {product.category}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Stock Badge */}
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          Number(product.stockQuantity || 0) > 0
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {Number(product.stockQuantity || 0) > 0
                          ? `${product.stockQuantity} in stock`
                          : "Out of Stock"}
                      </span>
                    </div>
                  </div>

                  {/* Media Viewport / Player */}
                  <div className="relative aspect-video w-full bg-slate-900 overflow-hidden flex items-center justify-center">
                    {isVideoActive && activeUrl ? (
                      isDirectVideo(activeUrl) ? (
                        <video
                          key={activeUrl}
                          src={activeUrl}
                          controls
                          className="h-full w-full object-contain bg-black"
                          preload="metadata"
                        />
                      ) : getYouTubeEmbedUrl(activeUrl) ? (
                        <iframe
                          src={getYouTubeEmbedUrl(activeUrl)}
                          title={`${product.name} Video`}
                          className="h-full w-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center p-4 text-center text-white">
                          <Film size={36} className="text-gray-400 mb-2" />
                          <p className="text-xs text-gray-300 truncate max-w-xs">{activeUrl}</p>
                          <a
                            href={activeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 rounded bg-green-700 px-3 py-1 text-xs font-semibold text-white hover:bg-green-800"
                          >
                            Open External Video
                          </a>
                        </div>
                      )
                    ) : activeUrl ? (
                      <div className="relative h-full w-full flex items-center justify-center bg-gray-50">
                        <img
                          src={getImageUrl(activeUrl, product.update_date_time || product.created_date_time || product.updatedAt || product.createdAt)}
                          alt={product.imageAltText || product.name}
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105 cursor-pointer"
                          onClick={() => openProductLightbox(product, currentActive.type === "gallery" ? currentActive.index + (hasVideo ? 2 : 1) : hasVideo ? 1 : 0)}
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-gray-400 p-6">
                        <ImageIcon size={38} className="opacity-40 mb-1" />
                        <span className="text-xs font-medium">No media uploaded</span>
                      </div>
                    )}

                    {/* Top Overlay Badges */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
                      {isVideoActive ? (
                        <span className="rounded-md bg-blue-600/90 backdrop-blur-sm px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm flex items-center gap-1">
                          <Play size={10} fill="currentColor" />
                          <span>Video</span>
                        </span>
                      ) : (
                        <span className="rounded-md bg-black/60 backdrop-blur-sm px-2 py-0.5 text-[11px] font-medium text-white shadow-sm">
                          {currentActive.type === "main" ? "Main Image" : `Gallery #${currentActive.index + 1}`}
                        </span>
                      )}

                      {isCurrentR2 && (
                        <span className="rounded-md bg-emerald-600/90 backdrop-blur-sm px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                          R2 Bucket
                        </span>
                      )}
                    </div>

                    {/* Top Right Quick Actions Overlay */}
                    {activeUrl && (
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(activeUrl)}
                          className="rounded-md bg-black/60 backdrop-blur-sm p-1.5 text-white hover:bg-black/80 transition"
                          title="Copy media URL"
                        >
                          {copiedUrl === activeUrl ? (
                            <Check size={13} className="text-green-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>

                        <a
                          href={activeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-md bg-black/60 backdrop-blur-sm p-1.5 text-white hover:bg-black/80 transition"
                          title="Open original media URL"
                        >
                          <ExternalLink size={13} />
                        </a>

                        <button
                          type="button"
                          onClick={() => openProductLightbox(product, isVideoActive ? 0 : hasVideo ? 1 : 0)}
                          className="rounded-md bg-black/60 backdrop-blur-sm p-1.5 text-white hover:bg-black/80 transition"
                          title="Open in full-screen Lightbox"
                        >
                          <Maximize2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Media Selector Bar (Switch between Main, Video, and Gallery images) */}
                  <div className="border-b border-gray-100 bg-gray-50/70 p-2.5">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                      {/* Main Image Thumbnail */}
                      {hasMain && (
                        <button
                          type="button"
                          onClick={() => setActiveMedia("main", 0)}
                          className={`relative h-12 w-12 shrink-0 rounded-lg border-2 overflow-hidden bg-white transition ${
                            currentActive.type === "main"
                              ? "border-green-600 ring-2 ring-green-100"
                              : "border-gray-200 hover:border-gray-300 opacity-70 hover:opacity-100"
                          }`}
                          title="Main Image"
                        >
                          <img
                            src={getImageUrl(product.mainImage, product.update_date_time || product.created_date_time || product.updatedAt || product.createdAt)}
                            alt="Main thumbnail"
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[9px] text-white text-center font-bold">
                            Main
                          </span>
                        </button>
                      )}

                      {/* Video Thumbnail */}
                      {hasVideo && (
                        <button
                          type="button"
                          onClick={() => setActiveMedia("video", 0)}
                          className={`relative h-12 w-12 shrink-0 rounded-lg border-2 overflow-hidden bg-slate-900 transition flex items-center justify-center ${
                            currentActive.type === "video"
                              ? "border-green-600 ring-2 ring-green-100"
                              : "border-gray-200 hover:border-gray-300 opacity-75 hover:opacity-100"
                          }`}
                          title="Product Video"
                        >
                          <Play size={16} className="text-white fill-white" />
                          <span className="absolute bottom-0 inset-x-0 bg-blue-600 text-[8px] text-white text-center font-bold tracking-tight">
                            Video
                          </span>
                        </button>
                      )}

                      {/* Gallery Thumbnails */}
                      {gallery.map((galleryUrl, gIdx) => (
                        <button
                          key={galleryUrl || gIdx}
                          type="button"
                          onClick={() => setActiveMedia("gallery", gIdx)}
                          className={`relative h-12 w-12 shrink-0 rounded-lg border-2 overflow-hidden bg-white transition ${
                            currentActive.type === "gallery" && currentActive.index === gIdx
                              ? "border-green-600 ring-2 ring-green-100"
                              : "border-gray-200 hover:border-gray-300 opacity-70 hover:opacity-100"
                          }`}
                          title={`Gallery Image ${gIdx + 1}`}
                        >
                          <img
                            src={galleryUrl}
                            alt={`Gallery ${gIdx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[9px] text-white text-center font-bold">
                            #{gIdx + 1}
                          </span>
                        </button>
                      ))}

                      {!hasMain && !hasVideo && gallery.length === 0 && (
                        <span className="text-[11px] text-gray-400 italic py-2">
                          No media added to this product
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Bottom: Pricing, Details, and Actions */}
                  <div className="flex-1 p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-base font-bold text-gray-900">
                            {product.currency || "₹"} {product.sellingPrice || "0.00"}
                          </span>
                          {product.mrp && Number(product.mrp) > Number(product.sellingPrice) && (
                            <span className="ml-2 text-xs text-gray-400 line-through">
                              {product.currency || "₹"} {product.mrp}
                            </span>
                          )}
                        </div>

                        {product.brand && (
                          <span className="text-xs font-medium text-gray-500">
                            {product.brand}
                          </span>
                        )}
                      </div>

                      {product.shortDescription && (
                        <p className="mt-2 text-xs text-gray-600 line-clamp-2">
                          {product.shortDescription}
                        </p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openProductLightbox(product, 0)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 shadow-sm"
                        >
                          <Eye size={13} className="text-green-700" />
                          <span>Lightbox</span>
                        </button>

                        {Boolean(product.specificationPdf || product.specificationDoc) && (() => {
                          const rawPdf = String(product.specificationPdf || product.specificationDoc).trim();
                          return (
                            <button
                              type="button"
                              onClick={() => setViewingDoc({ url: rawPdf, title: `Product Specification (${product.name})` })}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition shadow-sm"
                              title="View private Product Specification PDF"
                            >
                              <FileText size={13} />
                              <span>PDF Spec</span>
                            </button>
                          );
                        })()}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/addproduct?id=${product.id}`, {
                            state: { product, isEdit: true },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-100 border border-green-200 transition"
                      >
                        <Edit size={13} />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* ASSET GRID VIEW */
        allMediaAssets.length === 0 ? (
          <EmptyState
            search={search}
            selectedCategory={selectedCategory}
            mediaFilter={mediaFilter}
            onReset={() => {
              setSearch("");
              setSelectedCategory("all");
              setMediaTypeFilter("all");
            }}
            onAddProduct={() => navigate("/addproduct")}
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {allMediaAssets.map((asset, index) => {
              const isVideo = asset.type === "video";

              return (
                <div
                  key={asset.id}
                  onClick={() => openAssetLightbox(index)}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-gray-200 bg-gray-100 shadow-sm transition hover:shadow-md hover:border-green-400 cursor-pointer"
                >
                  {isVideo ? (
                    isDirectVideo(asset.url) ? (
                      <video
                        src={asset.url}
                        className="h-full w-full object-cover bg-black"
                        muted
                        preload="metadata"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-slate-900 text-white">
                        <Film size={32} className="text-gray-400" />
                      </div>
                    )
                  ) : (
                    <img
                      src={getImageUrl(asset.url, asset.product?.update_date_time || asset.product?.created_date_time || asset.product?.updatedAt || asset.product?.createdAt)}
                      alt={asset.altText || asset.productName}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  )}

                  {/* Badge: Video / Image Type */}
                  <div className="absolute top-2 left-2 flex items-center gap-1">
                    {isVideo ? (
                      <span className="flex items-center gap-1 rounded bg-blue-600/90 backdrop-blur-sm px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
                        <Play size={10} fill="currentColor" />
                        <span>Video</span>
                      </span>
                    ) : (
                      <span className="rounded bg-black/60 backdrop-blur-sm px-1.5 py-0.5 text-[10px] font-medium text-white shadow">
                        {asset.title}
                      </span>
                    )}

                    {asset.isR2 && (
                      <span className="rounded bg-emerald-600/90 backdrop-blur-sm px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
                        R2
                      </span>
                    )}
                  </div>

                  {/* Hover Overlay with info */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-end text-white">
                    <p className="font-semibold text-xs leading-snug truncate" title={asset.productName}>
                      {asset.productName}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between text-[11px] text-gray-300">
                      <span className="font-mono">{asset.productSku || asset.title}</span>
                      <Maximize2 size={13} className="text-white" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* 5. Full-Screen Interactive Lightbox Modal */}
      {lightbox.isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3 sm:p-6 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <div
            className="relative flex h-full max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-slate-950 text-white shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Lightbox Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 bg-slate-900/80">
              <div className="min-w-0 pr-4">
                <h3 className="text-base font-bold text-white truncate">
                  {lightbox.items[lightbox.currentIndex]?.title || lightbox.productName}
                </h3>
                <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5">
                  <span className="font-medium text-gray-300">
                    Item {lightbox.currentIndex + 1} of {lightbox.items.length}
                  </span>
                  {lightbox.productSku && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-[11px]">SKU: {lightbox.productSku}</span>
                    </>
                  )}
                  {lightbox.items[lightbox.currentIndex]?.isR2 && (
                    <>
                      <span>•</span>
                      <span className="rounded bg-emerald-700/80 px-1.5 py-0.2 text-[10px] font-semibold text-white">
                        Cloudflare R2 Bucket
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {lightbox.items[lightbox.currentIndex]?.url && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(lightbox.items[lightbox.currentIndex]?.url)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20 transition"
                      title="Copy media URL"
                    >
                      {copiedUrl === lightbox.items[lightbox.currentIndex]?.url ? (
                        <>
                          <Check size={13} className="text-green-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>

                    <a
                      href={lightbox.items[lightbox.currentIndex]?.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20 transition"
                      title="Open full resolution in new tab"
                    >
                      <ExternalLink size={13} />
                      <span>View</span>
                    </a>
                  </>
                )}

                <button
                  type="button"
                  onClick={closeLightbox}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition"
                  title="Close (ESC)"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Lightbox Media Viewport */}
            <div className="relative flex-1 flex items-center justify-center p-4 bg-black overflow-hidden select-none">
              {lightbox.items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevLightbox}
                    className="absolute left-4 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/90 hover:scale-105 border border-white/15 transition shadow-lg"
                    title="Previous (Left Arrow)"
                  >
                    <ChevronLeft size={24} />
                  </button>

                  <button
                    type="button"
                    onClick={nextLightbox}
                    className="absolute right-4 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/90 hover:scale-105 border border-white/15 transition shadow-lg"
                    title="Next (Right Arrow)"
                  >
                    <ChevronRight size={24} />
                  </button>
                </>
              )}

              {/* Media Element */}
              {lightbox.items[lightbox.currentIndex]?.type === "video" ? (
                isDirectVideo(lightbox.items[lightbox.currentIndex]?.url) ? (
                  <video
                    key={lightbox.items[lightbox.currentIndex]?.url}
                    src={lightbox.items[lightbox.currentIndex]?.url}
                    controls
                    autoPlay
                    className="max-h-[70vh] w-full max-w-4xl object-contain rounded-lg shadow-xl"
                  />
                ) : getYouTubeEmbedUrl(lightbox.items[lightbox.currentIndex]?.url) ? (
                  <iframe
                    src={getYouTubeEmbedUrl(lightbox.items[lightbox.currentIndex]?.url)}
                    title={lightbox.items[lightbox.currentIndex]?.title}
                    className="h-[65vh] w-full max-w-4xl rounded-lg shadow-xl border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center">
                    <Film size={48} className="text-gray-500 mb-3" />
                    <p className="text-sm text-gray-300 max-w-md break-all">
                      {lightbox.items[lightbox.currentIndex]?.url}
                    </p>
                    <a
                      href={lightbox.items[lightbox.currentIndex]?.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                    >
                      Open Video Link
                    </a>
                  </div>
                )
              ) : (
                <img
                  key={lightbox.items[lightbox.currentIndex]?.url}
                  src={lightbox.items[lightbox.currentIndex]?.url}
                  alt={lightbox.items[lightbox.currentIndex]?.alt || "Showcase image"}
                  className="max-h-[72vh] w-auto max-w-full object-contain rounded-lg shadow-xl transition-all"
                />
              )}
            </div>

            {/* Lightbox Footer Thumbnail Navigation Strip */}
            {lightbox.items.length > 1 && (
              <div className="border-t border-white/10 bg-slate-900/90 px-4 py-2.5">
                <div className="flex items-center justify-center gap-2 overflow-x-auto">
                  {lightbox.items.map((item, idx) => (
                    <button
                      key={item.url || idx}
                      type="button"
                      onClick={() =>
                        setLightbox((prev) => ({ ...prev, currentIndex: idx }))
                      }
                      className={`relative h-12 w-12 shrink-0 rounded-lg border-2 overflow-hidden transition ${
                        lightbox.currentIndex === idx
                          ? "border-green-500 ring-2 ring-green-400/40 scale-105"
                          : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      {item.type === "video" ? (
                        <div className="h-full w-full bg-slate-800 flex items-center justify-center text-white">
                          <Play size={14} fill="currentColor" />
                        </div>
                      ) : (
                        <img
                          src={item.url}
                          alt={`Thumbnail ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Secure In-App Document Viewer Modal */}
      {viewingDoc && (
        <SecureDocumentViewerModal
          docUrl={viewingDoc.url}
          title={viewingDoc.title}
          onClose={() => setViewingDoc(null)}
        />
      )}
    </div>
  );
}

function EmptyState({ search, selectedCategory, mediaFilter, onReset, onAddProduct }) {
  const isFiltered = Boolean(search || selectedCategory !== "all" || mediaFilter !== "all");

  return (
    <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white p-12 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-green-700">
        <Images size={28} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-gray-900">
        {isFiltered ? "No media matches your filter" : "No product media found"}
      </h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">
        {isFiltered
          ? "Try adjusting your search query, category, or media filter pill."
          : "Add products with showcase photos and videos to display them here in the gallery."}
      </p>

      <div className="mt-6 flex items-center justify-center gap-3">
        {isFiltered ? (
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-sm"
          >
            Clear Filters
          </button>
        ) : (
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 shadow-sm"
          >
            <Plus size={15} />
            <span>Add Your First Product</span>
          </button>
        )}
      </div>
    </div>
  );
}
