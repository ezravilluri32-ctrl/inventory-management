import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../features/auth/useAuth.js";
import "../styles/landing.css";

// Store Grocery Catalog Items
const STORE_CATALOG = [
  { id: "rice-sona", name: "Sona Masoori Rice (Kurnool)", nameTe: "సోనా మసూరి బియ్యం", category: "Staples", unit: "kg", price: 56, bagPrice: 1350, bagSize: "25 kg", inStock: true },
  { id: "rice-hmt", name: "HMT Royal Scented Rice", nameTe: "హెచ్‌ఎంటీ రాయల్ రైస్", category: "Staples", unit: "kg", price: 64, bagPrice: 1550, bagSize: "25 kg", inStock: true },
  { id: "oil-sunflower", name: "Freedom Refined Sunflower Oil", nameTe: "ఫ్రీడమ్ సన్‌ఫ్లవర్ ఆయిల్", category: "Oils", unit: "1 L Pouch", price: 138, bagPrice: 1620, bagSize: "12 L Box", inStock: true },
  { id: "oil-groundnut", name: "Pure Filtered Groundnut Oil", nameTe: "వేరుశనగ నూనె", category: "Oils", unit: "1 L", price: 185, bagPrice: 2150, bagSize: "12 L", inStock: true },
  { id: "ghee-cow", name: "Vijaya Pure Cow Ghee", nameTe: "విజయ ఆవు నెయ్యి", category: "Oils", unit: "500 ml", price: 320, inStock: true },
  { id: "dal-toor", name: "Premium Unpolished Toor Dal", nameTe: "కందిపప్పు", category: "Pulses", unit: "kg", price: 158, inStock: true },
  { id: "dal-moong", name: "Yellow Moong Dal (Split)", nameTe: "పెసరపప్పు", category: "Pulses", unit: "kg", price: 124, inStock: true },
  { id: "dal-chana", name: "Bengal Gram / Chana Dal", nameTe: "శనగపప్పు", category: "Pulses", unit: "kg", price: 92, inStock: true },
  { id: "flour-atta", name: "Aashirvaad Shudh Chakki Atta", nameTe: "ఆశీర్వాద్ గోధుమ పిండి", category: "Flours", unit: "5 kg", price: 235, inStock: true },
  { id: "sugar-crystal", name: "Refined White Crystal Sugar", nameTe: "పంచదార", category: "Staples", unit: "kg", price: 42, bagPrice: 1980, bagSize: "50 kg", inStock: true },
  { id: "salt-tata", name: "Tata Iodized Salt", nameTe: "టాటా ఉప్పు", category: "Staples", unit: "1 kg", price: 28, inStock: true },
  { id: "spice-chilli", name: "Guntur Teja Red Chilli Powder", nameTe: "గుంటూరు కారం పొడి", category: "Spices", unit: "500 g", price: 145, inStock: true },
  { id: "spice-turmeric", name: "Pure Salem Turmeric Powder", nameTe: "పసుపు పొడి", category: "Spices", unit: "250 g", price: 65, inStock: true },
  { id: "dairy-milk", name: "Heritage Daily Toned Milk", nameTe: "హెరిటేజ్ పాలు", category: "Dairy", unit: "500 ml", price: 29, inStock: true },
  { id: "tea-redlabel", name: "Brooke Bond Red Label Tea", nameTe: "రెడ్ లేబుల్ టీ", category: "Beverages", unit: "250 g", price: 130, inStock: true },
  { id: "cleaning-surf", name: "Surf Excel Easy Wash Powder", nameTe: "సర్ఫ్ ఎక్సెల్", category: "Household", unit: "1 kg", price: 142, inStock: true },
];

export default function LandingPage() {
  const { user, setUser } = useAuth();
  const videoRef = useRef(null);

  // Language & Theme state
  const [lang, setLang] = useState("en"); // 'en' | 'te'
  const [theme, setTheme] = useState(() => {
    return document.documentElement.getAttribute("data-theme") || "dark";
  });

  // Hero Video State (muted by default for browser autoplay policy)
  const [isMuted, setIsMuted] = useState(true);

  // Modals
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login"); // 'login' | 'register'
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirmPassword, setAuthConfirmPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);

  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [isServicesModalOpen, setIsServicesModalOpen] = useState(false);

  // Catalog State
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("All");
  const [cartItems, setCartItems] = useState({}); // { [productId]: quantity }

  // Delivery Checker State
  const [pincodeQuery, setPincodeQuery] = useState("");
  const [pincodeResult, setPincodeResult] = useState(null);

  // Order Tracking State
  const [trackingQuery, setTrackingQuery] = useState("");
  const [trackingResult, setTrackingResult] = useState(null);

  // Booking Form State
  const [bookingName, setBookingName] = useState("");
  const [bookingPhone, setBookingPhone] = useState("");
  const [deliveryType, setDeliveryType] = useState("pickup");
  const [timeSlot, setTimeSlot] = useState("morning");
  const [itemsText, setItemsText] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [orderNotes, setOrderNotes] = useState("");
  const [bookingStatus, setBookingStatus] = useState(null);

  // Contact Form State
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactStatus, setContactStatus] = useState({
    state: "idle",
    message: "",
  });

  // Sync theme attribute to document
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.body.setAttribute("data-theme", theme);
  }, [theme]);

  // Toggle Sound for background video
  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  // Check if store is currently open (7:00 AM to 10:00 PM IST)
  const [isStoreOpen] = useState(() => {
    const hours = new Date().getHours();
    return hours >= 7 && hours < 22;
  });

  const [todayDateLabel] = useState(() => {
    return new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  });

  // Filtered Catalog
  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return STORE_CATALOG.filter((item) => {
      const matchesCat = catalogCategory === "All" || item.category === catalogCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.nameTe.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [catalogSearch, catalogCategory]);

  // Cart calculation
  const cartSummary = useMemo(() => {
    let totalItems = 0;
    let totalPrice = 0;
    const itemLines = [];

    for (const [id, qty] of Object.entries(cartItems)) {
      if (qty > 0) {
        const product = STORE_CATALOG.find((p) => p.id === id);
        if (product) {
          totalItems += qty;
          totalPrice += product.price * qty;
          itemLines.push(`• ${product.name} (${qty} ${product.unit}) - ₹${product.price * qty}`);
        }
      }
    }

    return { totalItems, totalPrice, itemLines };
  }, [cartItems]);

  const updateCartQty = (id, delta) => {
    setCartItems((prev) => {
      const current = prev[id] || 0;
      const next = Math.max(0, current + delta);
      const updated = { ...prev };
      if (next === 0) {
        delete updated[id];
      } else {
        updated[id] = next;
      }
      return updated;
    });
  };

  // Transfer Cart to Booking Order Form
  const handleProceedToBooking = () => {
    if (cartSummary.itemLines.length > 0) {
      setItemsText((prev) => {
        const cartText = cartSummary.itemLines.join("\n");
        return prev ? `${prev}\n${cartText}` : cartText;
      });
    }
    setIsCatalogModalOpen(false);
    setIsBookingModalOpen(true);
  };

  // Quick category tag click in booking modal
  const addQuickTag = (tag) => {
    const entry = `• ${tag}`;
    setItemsText((prev) => (prev ? `${prev}\n${entry}` : entry));
  };

  // Pincode / Area delivery checker
  const handleCheckDelivery = (e) => {
    e.preventDefault();
    const query = pincodeQuery.trim().toLowerCase();
    if (!query) return;

    const availablePincodes = ["531034", "531031", "531035", "531001", "533001"];
    const availableAreas = ["k.kotapadu", "kotapadu", "anakapalli", "chodavaram", "medicherla", "gollapalle", "kakinada"];

    const isMatch =
      availablePincodes.includes(query) ||
      availableAreas.some((area) => query.includes(area));

    if (isMatch) {
      setPincodeResult({
        eligible: true,
        message: lang === "te"
          ? "ఈ ప్రాంతానికి 45 నిమిషాల్లో ఎక్స్‌ప్రెస్ డెలివరీ అందుబాటులో ఉంది! ₹499 పైన ఉచిత డెలివరీ."
          : "Express 45-Minute Delivery available to this location! Free delivery on orders above ₹499.",
      });
    } else {
      setPincodeResult({
        eligible: false,
        message: lang === "te"
          ? "ఈ ప్రాంతానికి స్టోర్ పికప్ అందుబాటులో ఉంది. ఆర్డర్ చేసిన 15 నిమిషాల్లో కౌంటర్ వద్ద సిద్ధంగా ఉంటుంది."
          : "Standard Store Pickup available. Orders packed and ready at the store counter in 15 minutes.",
      });
    }
  };

  // Live Order Tracking Search
  const handleTrackOrder = (e) => {
    e.preventDefault();
    const q = trackingQuery.trim();
    if (!q) return;

    setTrackingResult({
      ref: q.toUpperCase().startsWith("CVD-") ? q.toUpperCase() : `CVD-${q.slice(-6)}`,
      status: "Packing & Quality Check",
      step: 2,
      estimatedTime: "25 - 35 mins",
      items: itemsText || "Groceries & household essentials",
    });
  };

  // Handle Sign In & Register directly on Landing Page
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");

    if (authMode === "register" && authPassword !== authConfirmPassword) {
      setAuthError(
        lang === "te"
          ? "పాస్‌వర్డ్‌లు సరిపోలడం లేదు."
          : "Passwords do not match.",
      );
      return;
    }

    setIsAuthSubmitting(true);
    try {
      const response = await fetch(`/api/auth/${authMode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const result = await response.json();

      if (!response.ok) {
        setAuthError(
          result.error ||
            (lang === "te" ? "సైన్ ఇన్ విఫలమైంది." : "Authentication failed."),
        );
        return;
      }

      setUser(result.user);
      setAuthSuccess(
        lang === "te"
          ? `స్వాగతం, ${result.user.email}!`
          : `Welcome, ${result.user.email}!`,
      );
      setAuthPassword("");
      setAuthConfirmPassword("");
      setTimeout(() => {
        setIsAuthModalOpen(false);
        setAuthSuccess("");
      }, 700);
    } catch {
      setAuthError(
        lang === "te"
          ? "సర్వర్ కనెక్ట్ కావడం లేదు."
          : "Could not reach the server. Please try again.",
      );
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  // Handle Sign Out directly on Landing Page
  const handleSignOut = async () => {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (response.ok) {
        setUser(null);
      }
    } catch (err) {
      console.error("Logout error:", err);
      setUser(null);
    }
  };

  // Handle Booking Form Submit
  const handleBookingSubmit = (e) => {
    e.preventDefault();
    if (!bookingName.trim() || !bookingPhone.trim()) {
      alert(
        lang === "te"
          ? "దయచేసి మీ పేరు మరియు ఫోన్ నంబర్ నమోదు చేయండి."
          : "Please enter your name and phone number.",
      );
      return;
    }

    const refNumber = `CVD-${Math.floor(100000 + Math.random() * 900000)}`;
    setBookingStatus({
      ref: refNumber,
      date: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });

    const orderLines = [
      `*Order Ref: ${refNumber}*`,
      `*Store: C Vasundhara Departmental Stores*`,
      `Customer: ${bookingName}`,
      `Phone: ${bookingPhone}`,
      `Type: ${deliveryType === "delivery" ? "Home Delivery" : "Store Pickup"}`,
      `Slot: ${timeSlot}`,
      deliveryType === "delivery" ? `Address: ${deliveryAddress}` : "",
      `Payment: ${paymentMethod}`,
      `\n*Items:*`,
      itemsText || "General grocery order list",
      orderNotes ? `\nNotes: ${orderNotes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const waUrl = `https://wa.me/917569092867?text=${encodeURIComponent(orderLines)}`;
    window.open(waUrl, "_blank");
  };

  // Handle Contact Form Submit
  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setContactStatus({ state: "submitting", message: "" });

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          message: `${contactPhone ? `[Phone: ${contactPhone}] ` : ""}${contactMessage}`,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setContactStatus({
          state: "success",
          message:
            lang === "te"
              ? "ధన్యవాదాలు! మీ సందేశం విజయవంతంగా అందింది."
              : "Thank you! Your inquiry was sent successfully. We will get back to you shortly.",
        });
        setContactName("");
        setContactEmail("");
        setContactPhone("");
        setContactMessage("");
      } else {
        setContactStatus({
          state: "error",
          message:
            data.error ||
            (lang === "te"
              ? "లోపం జరిగింది. దయచేసి మళ్లీ ప్రయత్నించండి."
              : "Failed to send message. Please try again."),
        });
      }
    } catch {
      setContactStatus({
        state: "error",
        message:
          lang === "te"
            ? "కనెక్టివిటీ లోపం సంభవించింది."
            : "Network connection error. Please try again.",
      });
    }
  };

  return (
    <div className="landing-page" data-theme={theme}>
      {/* --------------------------------------------------------------------
          1. NAVIGATION BAR (Apogee Style: Left Brand, Center Dock, Right CTAs)
          -------------------------------------------------------------------- */}
      <header className="landing-header">
        <nav className="landing-nav" aria-label="Main navigation">
          {/* LEFT: Geometric Brand Mark + Name */}
          <Link to="/" className="landing-brand">
            <span className="landing-brand__mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
              </svg>
            </span>
            <div className="landing-brand__info">
              <span className="landing-brand__name">Vasundhara</span>
              <span className="landing-brand__sub">Department</span>
            </div>
          </Link>

          {/* CENTER: Floating Dark Frosted Glass Capsule Dock */}
          <div className="landing-nav__dock" role="navigation" aria-label="Quick links">
            <button
              type="button"
              className="landing-nav__dock-link"
              onClick={() => setIsCatalogModalOpen(true)}
            >
              <span>{lang === "te" ? "ఉత్పత్తులు" : "Products"}</span>
            </button>

            <button
              type="button"
              className="landing-nav__dock-link"
              onClick={() => setIsPricingModalOpen(true)}
            >
              <span>{lang === "te" ? "ధరలు" : "Pricing"}</span>
            </button>

            <button
              type="button"
              className="landing-nav__dock-link"
              onClick={() => setIsServicesModalOpen(true)}
            >
              <span>{lang === "te" ? "సేవలు" : "Services"}</span>
            </button>

            <button
              type="button"
              className="landing-nav__dock-link"
              onClick={() => setIsContactModalOpen(true)}
            >
              <span>{lang === "te" ? "సంప్రదించండి" : "Contact"}</span>
            </button>

            <div className="landing-nav__dock-divider" aria-hidden="true" />

            {/* Language Switch */}
            <button
              type="button"
              className="landing-nav__dock-icon-btn"
              onClick={() => setLang(lang === "en" ? "te" : "en")}
              title={lang === "en" ? "తెలుగులోకి మార్చండి" : "Switch to English"}
              aria-label="Language switch"
            >
              {lang === "en" ? "తె" : "EN"}
            </button>

            {/* Theme Switch - Clean minimal SVGs, NO emojis */}
            <button
              type="button"
              className="landing-nav__dock-icon-btn"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              aria-label="Theme switch"
            >
              {theme === "dark" ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>
          </div>

          {/* RIGHT: Login & Primary Action Pill */}
          <div className="landing-nav__actions">
            {/* Audio sound button - Clean minimal SVGs, NO emojis */}
            <button
              type="button"
              className="landing-nav__btn-icon"
              onClick={toggleMute}
              title={isMuted ? "Turn Sound On" : "Mute Sound"}
              aria-label="Toggle Sound"
            >
              {isMuted ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
              )}
            </button>

            {user ? (
              <>
                <button
                  type="button"
                  className="landing-nav__btn-login landing-nav__btn-login--signout"
                  onClick={handleSignOut}
                  title={`Signed in as ${user.email}`}
                >
                  {lang === "te" ? "సైన్ అవుట్" : "Sign Out"}
                </button>
                <Link to="/app" className="landing-nav__btn-cta">
                  <span>Business OS</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="landing-nav__btn-login"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                    setAuthSuccess("");
                    setIsAuthModalOpen(true);
                  }}
                >
                  {lang === "te" ? "సైన్ ఇన్" : "Sign In"}
                </button>
                <button
                  type="button"
                  className="landing-nav__btn-cta"
                  onClick={() => setIsBookingModalOpen(true)}
                >
                  {lang === "te" ? "బుక్ చేయండి" : "Book Now"}
                </button>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* --------------------------------------------------------------------
          2. LANDING BODY (Looping Cinematic Video Background - ZERO text, ZERO buttons)
          -------------------------------------------------------------------- */}
      <main className="landing-body" id="main-content">
        <div className="landing-body__video-container">
          <video
            ref={videoRef}
            className="landing-body__video"
            src="/hero-video.mp4"
            autoPlay
            loop
            muted={isMuted}
            playsInline
          />
          <div className="landing-body__vignette" aria-hidden="true" />
        </div>
      </main>

      {/* --------------------------------------------------------------------
          MODAL: STORE PRODUCTS & LIVE CATALOG EXPLORER
          -------------------------------------------------------------------- */}
      {isCatalogModalOpen && (
        <div className="landing-modal-backdrop" onClick={() => setIsCatalogModalOpen(false)}>
          <div className="landing-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="landing-modal-close"
              onClick={() => setIsCatalogModalOpen(false)}
              aria-label="Close modal"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="landing-modal-header">
              <h3>{lang === "te" ? "స్టోర్ కేటలాగ్ & నిత్యావసరాలు" : "Store Catalog & Groceries"}</h3>
              <p>
                {lang === "te"
                  ? "మా వద్ద లభించే అత్యుత్తమ నాణ్యత గల నిత్యావసర వస్తువులను అన్వేషించండి మరియు సులభంగా ఆర్డర్ చేయండి."
                  : "Explore our premium daily essentials, verified fresh stock, and wholesale prices."}
              </p>
            </div>

            <div style={{ padding: "0 2.2rem 2.2rem" }}>
              {/* Search & Category Tabs */}
              <div className="landing-catalog-search-row">
                <input
                  type="search"
                  className="landing-input"
                  placeholder={lang === "te" ? "బియ్యం, నూనె, పప్పులు, మసాలాలు శోధించండి..." : "Search rice, oil, pulses, spices, sugar..."}
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="landing-catalog-categories" role="tablist">
                {["All", "Staples", "Oils", "Pulses", "Flours", "Spices", "Dairy", "Beverages", "Household"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`landing-chip ${catalogCategory === cat ? "is-selected" : ""}`}
                    onClick={() => setCatalogCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Product Grid */}
              <div className="landing-catalog-grid">
                {filteredCatalog.map((product) => {
                  const qty = cartItems[product.id] || 0;
                  return (
                    <div className="landing-product-card" key={product.id}>
                      <div className="landing-product-header">
                        <span className="landing-product-cat">{product.category}</span>
                        <h4 className="landing-product-name">{lang === "te" ? product.nameTe : product.name}</h4>
                        <span className="landing-product-sub">{lang === "te" ? product.name : product.nameTe}</span>
                      </div>

                      <div className="landing-product-bottom">
                        <div>
                          <span className="landing-product-price">₹{product.price}</span>
                          <span className="landing-product-unit"> / {product.unit}</span>
                          {product.bagPrice && (
                            <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginTop: "2px" }}>
                              Bulk: ₹{product.bagPrice} ({product.bagSize})
                            </div>
                          )}
                        </div>

                        {qty === 0 ? (
                          <button
                            type="button"
                            className="landing-product-btn"
                            onClick={() => updateCartQty(product.id, 1)}
                          >
                            + Add
                          </button>
                        ) : (
                          <div className="landing-product-qty">
                            <button type="button" onClick={() => updateCartQty(product.id, -1)} aria-label="Decrease quantity">−</button>
                            <span>{qty}</span>
                            <button type="button" onClick={() => updateCartQty(product.id, 1)} aria-label="Increase quantity">+</button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cart Bar */}
              {cartSummary.totalItems > 0 && (
                <div className="landing-catalog-cart-bar">
                  <div>
                    <strong style={{ fontSize: "0.95rem", color: "var(--ink)" }}>
                      {cartSummary.totalItems} {cartSummary.totalItems === 1 ? "item" : "items"} selected
                    </strong>
                    <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                      Estimated Subtotal: <strong style={{ color: "var(--orange)" }}>₹{cartSummary.totalPrice}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="landing-btn-pill landing-btn-pill--primary"
                    onClick={handleProceedToBooking}
                  >
                    <span>Proceed to Order Sheet</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------------
          MODAL: DAILY COMMODITY MARKET RATES & PRICING
          -------------------------------------------------------------------- */}
      {isPricingModalOpen && (
        <div className="landing-modal-backdrop" onClick={() => setIsPricingModalOpen(false)}>
          <div className="landing-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="landing-modal-close"
              onClick={() => setIsPricingModalOpen(false)}
              aria-label="Close modal"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="landing-modal-header">
              <h3>{lang === "te" ? "నేటి మార్కెట్ ధరలు & హోల్‌సేల్ రేట్లు" : "Today's Market Rates & Wholesale Board"}</h3>
              <p>
                {lang === "te"
                  ? "తాజా మార్కెట్ ధరలు మరియు 25kg/50kg హోల్‌సేల్ బ్యాగులపై ప్రత్యేక తగ్గింపులు."
                  : "Daily verified retail and wholesale prices for household essentials in K.Kotapadu."}
              </p>
            </div>

            <div style={{ padding: "0 2.2rem 2.2rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                  Updated today: <strong>{todayDateLabel}</strong>
                </span>
                <span className="landing-status-badge landing-status-badge--open">
                  <span className="landing-status-dot" aria-hidden="true" />
                  <span>Fair Pricing Guarantee</span>
                </span>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table className="landing-price-table">
                  <thead>
                    <tr>
                      <th>Essential Item</th>
                      <th>Category</th>
                      <th>Retail Rate</th>
                      <th>Wholesale / Bulk</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STORE_CATALOG.filter((p) => p.bagPrice || p.price > 40).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.name}</strong>
                          <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>{item.nameTe}</div>
                        </td>
                        <td>{item.category}</td>
                        <td>
                          <strong style={{ color: "var(--ink)" }}>₹{item.price}</strong> / {item.unit}
                        </td>
                        <td>
                          {item.bagPrice ? (
                            <span style={{ color: "var(--orange)", fontWeight: 700 }}>
                              ₹{item.bagPrice} <small style={{ color: "var(--muted)" }}>({item.bagSize})</small>
                            </span>
                          ) : (
                            <span style={{ color: "var(--muted)" }}>Per unit</span>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="landing-product-btn"
                            onClick={() => {
                              addQuickTag(`${item.name} (${item.unit})`);
                              setIsPricingModalOpen(false);
                              setIsBookingModalOpen(true);
                            }}
                          >
                            Order
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "1rem", borderTop: "1px solid var(--line)" }}>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
                  Are you the store administrator? Log into the billing POS.
                </p>
                <Link to="/app" className="landing-btn-pill landing-btn-pill--primary">
                  <span>Merchant OS</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------------
          MODAL: STORE SERVICES, HOURS & PINCODE DELIVERY CHECKER
          -------------------------------------------------------------------- */}
      {isServicesModalOpen && (
        <div className="landing-modal-backdrop" onClick={() => setIsServicesModalOpen(false)}>
          <div className="landing-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="landing-modal-close"
              onClick={() => setIsServicesModalOpen(false)}
              aria-label="Close modal"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="landing-modal-header">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                <h3>{lang === "te" ? "స్టోర్ సేవలు & డెలివరీ సమాచారం" : "Store Services & Delivery Information"}</h3>
                <span className={`landing-status-badge ${isStoreOpen ? "landing-status-badge--open" : ""}`}>
                  <span className="landing-status-dot" aria-hidden="true" />
                  <span>{isStoreOpen ? (lang === "te" ? "ప్రస్తుతం తెరిచి ఉంది" : "Open Now • Till 10:00 PM") : (lang === "te" ? "మూసివేయబడింది" : "Closed • Opens 7:00 AM")}</span>
                </span>
              </div>
              <p>
                {lang === "te"
                  ? "సి. వసుంధర డిపార్ట్‌మెంటల్ స్టోర్స్ కస్టమర్ల సౌలభ్యం కోసం అందించే ప్రత్యేక సేవలు."
                  : "Direct door delivery, click & collect, and trusted monthly khata ledger for local families."}
              </p>
            </div>

            <div style={{ padding: "0 2.2rem 2.2rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              {/* Delivery Checker */}
              <div style={{ padding: "1.25rem", borderRadius: "var(--radius-md)", background: "var(--surface-subtle)", border: "1px solid var(--line)" }}>
                <h4 style={{ margin: "0 0 0.4rem", fontSize: "0.98rem", color: "var(--ink)" }}>
                  {lang === "te" ? "డెలివరీ అర్హత తనిఖీ చేయండి" : "Check Delivery to Your Area / Pincode"}
                </h4>
                <p style={{ margin: "0 0 0.85rem", fontSize: "0.85rem", color: "var(--muted)" }}>
                  Enter your pincode (e.g. 531034) or town name to verify delivery schedule.
                </p>

                <form onSubmit={handleCheckDelivery} style={{ display: "flex", gap: "0.6rem" }}>
                  <input
                    type="text"
                    className="landing-input"
                    placeholder="e.g. 531034 or K.Kotapadu"
                    value={pincodeQuery}
                    onChange={(e) => setPincodeQuery(e.target.value)}
                  />
                  <button type="submit" className="landing-btn-pill landing-btn-pill--primary">
                    Check
                  </button>
                </form>

                {pincodeResult && (
                  <div
                    style={{
                      marginTop: "0.85rem",
                      padding: "0.75rem 1rem",
                      borderRadius: "8px",
                      fontSize: "0.88rem",
                      fontWeight: 600,
                      backgroundColor: pincodeResult.eligible ? "rgba(34, 197, 94, 0.12)" : "var(--surface)",
                      color: pincodeResult.eligible ? "#15803d" : "var(--ink)",
                      border: `1px solid ${pincodeResult.eligible ? "rgba(34, 197, 94, 0.35)" : "var(--line)"}`,
                    }}
                  >
                    {pincodeResult.message}
                  </div>
                )}
              </div>

              {/* 4 Pillars */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1rem" }}>
                <div style={{ padding: "1rem", borderRadius: "var(--radius-md)", background: "var(--surface-subtle)", border: "1px solid var(--line)" }}>
                  <h4 style={{ margin: "0 0 0.35rem", fontSize: "0.95rem", color: "var(--ink)" }}>
                    45-Min Express Home Delivery
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.5 }}>
                    Same-day quick delivery in K.Kotapadu and neighboring Anakapalli villages. Free delivery on orders over ₹499.
                  </p>
                </div>

                <div style={{ padding: "1rem", borderRadius: "var(--radius-md)", background: "var(--surface-subtle)", border: "1px solid var(--line)" }}>
                  <h4 style={{ margin: "0 0 0.35rem", fontSize: "0.95rem", color: "var(--ink)" }}>
                    15-Min Click & Collect Pickup
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.5 }}>
                    Book online or via WhatsApp. Your order is weighed, packed, and kept ready at the counter for quick pickup.
                  </p>
                </div>

                <div style={{ padding: "1rem", borderRadius: "var(--radius-md)", background: "var(--surface-subtle)", border: "1px solid var(--line)" }}>
                  <h4 style={{ margin: "0 0 0.35rem", fontSize: "0.95rem", color: "var(--ink)" }}>
                    Monthly Family Khata Ledger
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.5 }}>
                    Trusted monthly credit accounts (Udhaar) for neighborhood families with itemized bill tracking.
                  </p>
                </div>

                <div style={{ padding: "1rem", borderRadius: "var(--radius-md)", background: "var(--surface-subtle)", border: "1px solid var(--line)" }}>
                  <h4 style={{ margin: "0 0 0.35rem", fontSize: "0.95rem", color: "var(--ink)" }}>
                    Operating Hours: 7 AM – 10 PM
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.5 }}>
                    Open 7 days a week, Monday through Sunday. Phone hotline (+91 7569092867) active throughout working hours.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------------
          MODAL: SIGN IN / REGISTER (Directly on Landing Page)
          -------------------------------------------------------------------- */}
      {isAuthModalOpen && (
        <div className="landing-modal-backdrop" onClick={() => setIsAuthModalOpen(false)}>
          <div className="landing-modal-card landing-modal-card--auth" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="landing-modal-close"
              onClick={() => setIsAuthModalOpen(false)}
              aria-label="Close modal"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="landing-modal-header">
              <div
                className="landing-brand__mark"
                style={{
                  width: "38px",
                  height: "38px",
                  fontSize: "1.25rem",
                  marginBottom: "0.75rem",
                }}
              >
                V
              </div>
              <h3>
                {authMode === "login"
                  ? lang === "te"
                    ? "వసుంధర స్టోర్స్ సైన్ ఇన్"
                    : "Sign In to Vasundhara Stores"
                  : lang === "te"
                    ? "ఖాతాను సృష్టించండి"
                    : "Create an Account"}
              </h3>
              <p>
                {authMode === "login"
                  ? lang === "te"
                    ? "మీ బిజినెస్ డేటాను యాక్సెస్ చేయడానికి మీ ఖాతాలోకి సైన్ ఇన్ చేయండి."
                    : "Access your shop workspace, billing, and inventory."
                  : lang === "te"
                    ? "కొత్త ఖాతాను సృష్టించి మీ షాపును సమర్థవంతంగా నిర్వహించండి."
                    : "Register a new account to sync and manage your store."}
              </p>
            </div>

            <form
              onSubmit={handleAuthSubmit}
              style={{
                padding: "0 2.2rem 2.2rem",
                display: "flex",
                flexDirection: "column",
                gap: "1.1rem",
              }}
            >
              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="landing-auth-email">
                  {lang === "te" ? "ఇమెయిల్ చిరునామా" : "Email Address"} <small>*</small>
                </label>
                <input
                  id="landing-auth-email"
                  type="email"
                  className="landing-input"
                  placeholder="e.g. shopowner@gmail.com"
                  autoComplete="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  required
                />
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="landing-auth-password">
                  {lang === "te" ? "పాస్‌వర్డ్" : "Password"} <small>*</small>
                </label>
                <input
                  id="landing-auth-password"
                  type="password"
                  className="landing-input"
                  placeholder="••••••••"
                  autoComplete={authMode === "register" ? "new-password" : "current-password"}
                  minLength={8}
                  maxLength={72}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                />
              </div>

              {authMode === "register" && (
                <div className="landing-form-group">
                  <label className="landing-form-label" htmlFor="landing-auth-confirm">
                    {lang === "te" ? "పాస్‌వర్డ్ నిర్ధారించండి" : "Confirm Password"} <small>*</small>
                  </label>
                  <input
                    id="landing-auth-confirm"
                    type="password"
                    className="landing-input"
                    placeholder="••••••••"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    value={authConfirmPassword}
                    onChange={(e) => setAuthConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              )}

              {authError && (
                <p
                  style={{
                    fontSize: "0.88rem",
                    padding: "0.65rem 0.9rem",
                    borderRadius: "8px",
                    margin: 0,
                    backgroundColor: "var(--red-soft)",
                    color: "var(--red-deep)",
                    border: "1px solid var(--red)",
                  }}
                  role="alert"
                >
                  {authError}
                </p>
              )}

              {authSuccess && (
                <p
                  style={{
                    fontSize: "0.88rem",
                    padding: "0.65rem 0.9rem",
                    borderRadius: "8px",
                    margin: 0,
                    backgroundColor: "var(--orange-soft)",
                    color: "var(--orange-deep)",
                    border: "1px solid var(--orange)",
                  }}
                  role="status"
                >
                  {authSuccess}
                </p>
              )}

              <button
                type="submit"
                className="landing-btn-pill landing-btn-pill--primary"
                disabled={isAuthSubmitting}
                style={{
                  width: "100%",
                  justifyContent: "center",
                  marginTop: "0.3rem",
                }}
              >
                {isAuthSubmitting
                  ? lang === "te"
                    ? "వేచి ఉండండి..."
                    : "Please wait..."
                  : authMode === "register"
                    ? lang === "te"
                      ? "ఖాతా సృష్టించండి →"
                      : "Create Account →"
                    : lang === "te"
                      ? "సైన్ ఇన్ చేయండి →"
                      : "Sign In →"}
              </button>

              <div
                style={{
                  textAlign: "center",
                  marginTop: "0.4rem",
                  fontSize: "0.88rem",
                  color: "var(--muted)",
                }}
              >
                {authMode === "register" ? (
                  <>
                    <span>{lang === "te" ? "ఇప్పటికే ఖాతా ఉందా? " : "Already have an account? "}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("login");
                        setAuthError("");
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--orange)",
                        fontWeight: 700,
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      {lang === "te" ? "సైన్ ఇన్" : "Sign In"}
                    </button>
                  </>
                ) : (
                  <>
                    <span>{lang === "te" ? "కొత్త వాడుకరా? " : "New to Vasundhara OS? "}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("register");
                        setAuthError("");
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--orange)",
                        fontWeight: 700,
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      {lang === "te" ? "ఖాతా తెరవండి" : "Create an account"}
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------------
          MODAL: BOOKING / ORDER SHEET (Opens on demand from nav "Book Now")
          -------------------------------------------------------------------- */}
      {isBookingModalOpen && (
        <div className="landing-modal-backdrop" onClick={() => setIsBookingModalOpen(false)}>
          <div className="landing-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="landing-modal-close"
              onClick={() => setIsBookingModalOpen(false)}
              aria-label="Close modal"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="landing-modal-header">
              <h3>{lang === "te" ? "నిత్యావసరాల ఆర్డర్ / బుకింగ్" : "Book Your Grocery Order"}</h3>
              <p>
                {lang === "te"
                  ? "మీకు కావలసిన వస్తువుల వివరాలు నమోదు చేయండి. షాపులో సిద్ధంగా ఉంచుతాము లేదా డెలివరీ చేస్తాము."
                  : "Place a quick pickup or delivery order. We prepare your items fresh and fast."}
              </p>
            </div>

            {bookingStatus ? (
              <div style={{ textAlign: "center", padding: "2rem 1.5rem" }}>
                {/* Clean SVG Check Circle Badge - NO emojis */}
                <div className="landing-success-badge" aria-hidden="true" style={{ margin: "0 auto 1.25rem" }}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>

                <h3 style={{ fontSize: "1.5rem", color: "var(--orange)", margin: "0 0 0.5rem" }}>
                  Order Reserved Successfully
                </h3>
                <p style={{ fontSize: "1rem", color: "var(--ink)", marginBottom: "0.5rem" }}>
                  Order Reference: <strong>{bookingStatus.ref}</strong> (Placed at {bookingStatus.date})
                </p>
                <p style={{ color: "var(--muted)", maxWidth: "500px", margin: "0 auto 1.5rem" }}>
                  A confirmation has been prepared for WhatsApp dispatch to our shop desk at <strong>+91 7569092867</strong>.
                </p>

                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="landing-btn-pill landing-btn-pill--primary"
                    onClick={() => {
                      setTrackingQuery(bookingStatus.ref);
                      setBookingStatus(null);
                    }}
                  >
                    Track This Order
                  </button>
                  <button
                    type="button"
                    className="landing-btn-pill"
                    onClick={() => {
                      setBookingStatus(null);
                      setItemsText("");
                    }}
                  >
                    Place Another Order
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} style={{ padding: "0 2rem 2rem" }}>
                <div className="landing-form-grid">
                  <div className="landing-form-group">
                    <label className="landing-form-label" htmlFor="modal-booking-name">
                      {lang === "te" ? "మీ పేరు" : "Full Name"} <small>*</small>
                    </label>
                    <input
                      id="modal-booking-name"
                      type="text"
                      className="landing-input"
                      placeholder="e.g. Ramesh Kumar"
                      value={bookingName}
                      onChange={(e) => setBookingName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="landing-form-group">
                    <label className="landing-form-label" htmlFor="modal-booking-phone">
                      {lang === "te" ? "వాట్సాప్ / ఫోన్" : "Phone / WhatsApp"} <small>*</small>
                    </label>
                    <input
                      id="modal-booking-phone"
                      type="tel"
                      className="landing-input"
                      placeholder="e.g. 7569092867"
                      value={bookingPhone}
                      onChange={(e) => setBookingPhone(e.target.value)}
                      required
                    />
                  </div>

                  <div className="landing-form-group">
                    <label className="landing-form-label">
                      {lang === "te" ? "ఆర్డర్ విధానం" : "Order Type"}
                    </label>
                    <div className="landing-pills-row">
                      <button
                        type="button"
                        className={`landing-chip ${deliveryType === "pickup" ? "is-selected" : ""}`}
                        onClick={() => setDeliveryType("pickup")}
                      >
                        Store Pickup
                      </button>
                      <button
                        type="button"
                        className={`landing-chip ${deliveryType === "delivery" ? "is-selected" : ""}`}
                        onClick={() => setDeliveryType("delivery")}
                      >
                        Home Delivery
                      </button>
                    </div>
                  </div>

                  <div className="landing-form-group">
                    <label className="landing-form-label" htmlFor="modal-booking-slot">
                      {lang === "te" ? "సమయం" : "Slot"}
                    </label>
                    <select
                      id="modal-booking-slot"
                      className="landing-select"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                    >
                      <option value="morning">Morning (7:00 AM – 11:00 AM)</option>
                      <option value="afternoon">Afternoon (1:00 PM – 4:00 PM)</option>
                      <option value="evening">Evening (5:00 PM – 9:30 PM)</option>
                    </select>
                  </div>

                  <div className="landing-form-group landing-form-group--full">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.2rem" }}>
                      <label className="landing-form-label">
                        {lang === "te" ? "త్వరిత వస్తువులు" : "Quick Item Tags"}
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsCatalogModalOpen(true)}
                        style={{ background: "none", border: "none", color: "var(--orange)", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                      >
                        Browse Full Catalog
                      </button>
                    </div>
                    <div className="landing-pills-row">
                      {[
                        "Sona Masoori Rice - 25 kg",
                        "Freedom Sunflower Oil - 1 L",
                        "Toor Dal - 1 kg",
                        "Cow Ghee - 500 ml",
                        "Chakki Atta - 5 kg",
                        "Crystal Sugar - 2 kg",
                        "Tata Salt - 1 kg",
                        "Farm Fresh Milk - 1 pkt",
                      ].map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          className="landing-chip"
                          onClick={() => addQuickTag(tag)}
                        >
                          + {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="landing-form-group landing-form-group--full">
                    <label className="landing-form-label" htmlFor="modal-booking-items">
                      {lang === "te" ? "సరుకుల జాబితా" : "Grocery Items & Quantity"} <small>*</small>
                    </label>
                    <textarea
                      id="modal-booking-items"
                      className="landing-textarea"
                      placeholder="e.g.&#10;• Sona Masoori Rice - 25 kg&#10;• Toor Dal - 2 kg&#10;• Freedom Sunflower Oil - 2 L"
                      value={itemsText}
                      onChange={(e) => setItemsText(e.target.value)}
                      required
                    />
                  </div>

                  {deliveryType === "delivery" && (
                    <div className="landing-form-group landing-form-group--full">
                      <label className="landing-form-label" htmlFor="modal-booking-address">
                        {lang === "te" ? "డెలివరీ చిరునామా" : "Delivery Address & Landmark"} <small>*</small>
                      </label>
                      <input
                        id="modal-booking-address"
                        type="text"
                        className="landing-input"
                        placeholder="Near United Rock Church, K.Kotapadu - 531034"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="landing-form-group">
                    <label className="landing-form-label" htmlFor="modal-booking-payment">
                      {lang === "te" ? "చెల్లింపు" : "Payment"}
                    </label>
                    <select
                      id="modal-booking-payment"
                      className="landing-select"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    >
                      <option value="cod">Cash on Delivery / Pickup</option>
                      <option value="upi">UPI (PhonePe / GPay)</option>
                      <option value="credit">Store Account (Khata)</option>
                    </select>
                  </div>

                  <div className="landing-form-group">
                    <label className="landing-form-label" htmlFor="modal-booking-notes">
                      {lang === "te" ? "సూచనలు" : "Notes"}
                    </label>
                    <input
                      id="modal-booking-notes"
                      type="text"
                      className="landing-input"
                      placeholder="Optional notes"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                    />
                  </div>
                </div>

                <div className="landing-booking-submit">
                  <p className="landing-booking-note">
                    Direct confirmation to shop desk (+91 7569092867) via WhatsApp.
                  </p>
                  <button type="submit" className="landing-btn-pill landing-btn-pill--primary">
                    <span>Confirm & Send Order</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </div>
              </form>
            )}

            {/* Quick Order Tracking Section */}
            <div style={{ padding: "1.25rem 2rem", borderTop: "1px solid var(--line)", background: "var(--surface-subtle)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                <strong style={{ fontSize: "0.92rem", color: "var(--ink)" }}>Track An Existing Order</strong>
                <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>Enter Reference Code</span>
              </div>
              <form onSubmit={handleTrackOrder} style={{ display: "flex", gap: "0.6rem" }}>
                <input
                  type="text"
                  className="landing-input"
                  placeholder="e.g. CVD-849201"
                  value={trackingQuery}
                  onChange={(e) => setTrackingQuery(e.target.value)}
                />
                <button type="submit" className="landing-btn-pill">
                  Track
                </button>
              </form>

              {trackingResult && (
                <div style={{ marginTop: "1rem", padding: "1rem", borderRadius: "var(--radius-md)", background: "var(--surface)", border: "1px solid var(--line)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <strong>{trackingResult.ref}</strong>
                    <span className="landing-status-badge landing-status-badge--open">
                      <span className="landing-status-dot" aria-hidden="true" />
                      <span>{trackingResult.status}</span>
                    </span>
                  </div>
                  <div className="landing-tracking-timeline">
                    <div className="landing-tracking-step is-done">
                      <div className="landing-tracking-step-dot">1</div>
                      <div className="landing-tracking-step-content">
                        <h4>Order Received</h4>
                        <p>Verified by store counter clerk</p>
                      </div>
                    </div>
                    <div className="landing-tracking-step is-active">
                      <div className="landing-tracking-step-dot">2</div>
                      <div className="landing-tracking-step-content">
                        <h4>Packing & Quality Check</h4>
                        <p>Items being weighed and packed (Est: {trackingResult.estimatedTime})</p>
                      </div>
                    </div>
                    <div className="landing-tracking-step">
                      <div className="landing-tracking-step-dot">3</div>
                      <div className="landing-tracking-step-content">
                        <h4>Ready for Pickup / Out for Delivery</h4>
                        <p>Available at counter or on delivery vehicle</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------------
          MODAL: CONTACT US (Opens on demand from nav "Contact")
          -------------------------------------------------------------------- */}
      {isContactModalOpen && (
        <div className="landing-modal-backdrop" onClick={() => setIsContactModalOpen(false)}>
          <div className="landing-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="landing-modal-close"
              onClick={() => setIsContactModalOpen(false)}
              aria-label="Close modal"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="landing-modal-header">
              <h3>{lang === "te" ? "సంప్రదించండి" : "Contact C Vasundhara Departmental Stores"}</h3>
              <div style={{ marginTop: "0.85rem", display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.9rem", color: "var(--muted)" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: "2px" }}>
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>K.Kotapadu, Opposite to United Rock Church, Anakapalli district, PIN code 531034</span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <a href="tel:7569092867" style={{ color: "var(--orange)", textDecoration: "none", fontWeight: 700 }}>
                    7569092867
                  </a>
                  <span style={{ margin: "0 0.35rem" }}>•</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <a href="mailto:ezravilluri32@gmail.com" style={{ color: "var(--orange)", textDecoration: "none" }}>
                    ezravilluri32@gmail.com
                  </a>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              style={{
                padding: "0 2rem 2rem",
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="modal-contact-name">
                  Name <small>*</small>
                </label>
                <input
                  id="modal-contact-name"
                  type="text"
                  className="landing-input"
                  placeholder="Your full name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  required
                />
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="modal-contact-email">
                  Email Address <small>*</small>
                </label>
                <input
                  id="modal-contact-email"
                  type="email"
                  className="landing-input"
                  placeholder="e.g. yourname@gmail.com"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  required
                />
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="modal-contact-phone">
                  Phone Number
                </label>
                <input
                  id="modal-contact-phone"
                  type="tel"
                  className="landing-input"
                  placeholder="e.g. 7569092867"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="modal-contact-msg">
                  Message <small>*</small>
                </label>
                <textarea
                  id="modal-contact-msg"
                  className="landing-textarea"
                  style={{ minHeight: "90px" }}
                  placeholder="How can we assist you?"
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  required
                />
              </div>

              {contactStatus.message && (
                <p
                  style={{
                    fontSize: "0.9rem",
                    padding: "0.75rem 1rem",
                    borderRadius: "8px",
                    margin: 0,
                    backgroundColor:
                      contactStatus.state === "success"
                        ? "var(--orange-soft)"
                        : "var(--red-soft)",
                    color:
                      contactStatus.state === "success"
                        ? "var(--orange-deep)"
                        : "var(--red-deep)",
                    border: `1px solid ${contactStatus.state === "success" ? "var(--orange)" : "var(--red)"}`,
                  }}
                >
                  {contactStatus.message}
                </p>
              )}

              <button
                type="submit"
                className="landing-btn-pill landing-btn-pill--primary"
                disabled={contactStatus.state === "submitting"}
                style={{ alignSelf: "flex-start" }}
              >
                {contactStatus.state === "submitting" ? "Sending message..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
