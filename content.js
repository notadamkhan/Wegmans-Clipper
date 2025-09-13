// Wegmans Coupon Clipper Content Script
class WegmansCouponClipper {
  constructor() {
    this.isRunning = false;
    this.isScrolling = false;
    this.clippedCount = 0;
    this.totalCoupons = 0;
    this.delay = 300; // 300ms delay between clicks
    this.maxRetries = 3;
    this.retryCount = 0;

    this.init();
  }

  init() {
    console.log("Wegmans Coupon Clipper initialized");
    this.setupMessageListener();
    this.createFloatingButton();
    this.waitForPageLoad();
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === "startClipping") {
        this.startClipping();
        sendResponse({ success: true });
      } else if (request.action === "stopClipping") {
        this.stopClipping();
        sendResponse({ success: true });
      } else if (request.action === "getStatus") {
        sendResponse({
          isRunning: this.isRunning,
          clippedCount: this.clippedCount,
          totalCoupons: this.totalCoupons,
        });
      }
    });
  }

  async waitForPageLoad() {
    // Wait for the page to fully load and coupons to be rendered
    const checkForCoupons = async () => {
      // First, scroll to load all coupons
      await this.scrollToLoadAllCoupons();

      // Then check for coupons
      const coupons = this.findCouponButtons();
      if (coupons.length > 0) {
        this.totalCoupons = coupons.length;
        console.log(`Found ${coupons.length} coupons on the page`);
        this.updateStatus();
      } else {
        // Retry after a short delay if coupons aren't loaded yet
        setTimeout(checkForCoupons, 2000);
      }
    };

    // Start checking after a short delay to allow page to load
    setTimeout(checkForCoupons, 1000);
  }

  findCouponButtons() {
    // Multiple selectors to catch different coupon button patterns
    const selectors = [
      // Common button patterns
      'button[data-testid*="clip"]',
      'button[data-testid*="coupon"]',
      'button[aria-label*="clip"]',
      'button[aria-label*="coupon"]',
      'button[class*="clip"]',
      'button[class*="coupon"]',

      // Generic button patterns that might be coupon buttons
      // Note: :contains() is not supported in all browsers, so we'll handle this in filtering

      // Specific Wegmans patterns (based on common e-commerce patterns)
      "[data-coupon-id] button",
      ".coupon-card button",
      ".coupon-item button",
      '[class*="coupon"] button',

      // Fallback: any button that might be a coupon button
      'button[type="button"]:not([aria-label*="menu"]):not([aria-label*="search"]):not([aria-label*="account"])',
    ];

    let buttons = [];

    for (const selector of selectors) {
      try {
        const found = document.querySelectorAll(selector);
        buttons = buttons.concat(Array.from(found));
      } catch (e) {
        console.log(`Selector failed: ${selector}`, e);
      }
    }

    // Filter out buttons that are likely not coupon buttons
    buttons = buttons.filter((button) => {
      const text = button.textContent?.toLowerCase() || "";
      const ariaLabel = button.getAttribute("aria-label")?.toLowerCase() || "";
      const className = button.className?.toLowerCase() || "";

      // Skip navigation and UI buttons
      if (
        text.includes("menu") ||
        text.includes("search") ||
        text.includes("account") ||
        text.includes("cart") ||
        text.includes("sign") ||
        text.includes("login") ||
        text.includes("logout") ||
        text.includes("profile") ||
        text.includes("settings") ||
        ariaLabel.includes("menu") ||
        ariaLabel.includes("search") ||
        ariaLabel.includes("account") ||
        ariaLabel.includes("cart") ||
        ariaLabel.includes("sign") ||
        className.includes("nav") ||
        className.includes("header") ||
        className.includes("menu") ||
        className.includes("search") ||
        className.includes("account")
      ) {
        return false;
      }

      // Look for coupon-related text or attributes
      return (
        text.includes("clip") ||
        text.includes("add") ||
        text.includes("save") ||
        text.includes("redeem") ||
        text.includes("coupon") ||
        text.includes("offer") ||
        text.includes("deal") ||
        text.includes("discount") ||
        ariaLabel.includes("clip") ||
        ariaLabel.includes("coupon") ||
        ariaLabel.includes("add") ||
        ariaLabel.includes("save") ||
        className.includes("clip") ||
        className.includes("coupon") ||
        className.includes("add") ||
        className.includes("save") ||
        button.hasAttribute("data-coupon-id") ||
        button.hasAttribute("data-offer-id") ||
        button.closest('[class*="coupon"]') ||
        button.closest('[class*="offer"]') ||
        button.closest('[class*="deal"]')
      );
    });

    // Remove duplicates
    return [...new Set(buttons)];
  }

  async startClipping() {
    if (this.isRunning) {
      console.log("Clipping already in progress");
      return;
    }

    this.isRunning = true;
    this.clippedCount = 0;
    this.retryCount = 0;

    console.log("Starting coupon clipping...");
    this.updateStatus();

    // Scroll to load all coupons first
    console.log("Scrolling to load all coupons...");
    await this.scrollToLoadAllCoupons();

    // Wait a bit for any dynamic content to load after scrolling
    await this.delayAsync(1000);

    // Get all coupons after scrolling
    const coupons = this.findCouponButtons();
    this.totalCoupons = coupons.length;

    if (coupons.length === 0) {
      console.log("No coupons found to clip");
      this.isRunning = false;
      this.updateStatus();
      return;
    }

    // Count available vs already clipped coupons
    const availableCoupons = coupons.filter((coupon) =>
      this.isCouponAvailable(coupon)
    );
    const alreadyClipped = coupons.length - availableCoupons.length;

    console.log(
      `Found ${coupons.length} total coupons: ${availableCoupons.length} available, ${alreadyClipped} already clipped`
    );
    this.updateStatus();

    // Process only available coupons
    for (let i = 0; i < availableCoupons.length && this.isRunning; i++) {
      const coupon = availableCoupons[i];

      try {
        // Scroll to the coupon to ensure it's visible
        coupon.scrollIntoView({ behavior: "smooth", block: "center" });
        await this.delayAsync(200);

        // Double-check if coupon is still available
        if (this.isCouponAvailable(coupon)) {
          console.log(`Clipping coupon ${i + 1}/${availableCoupons.length}`);

          // Click the coupon button
          coupon.click();
          this.clippedCount++;

          // Update button status with live count
          this.updateFloatingButton();

          // Wait for the action to complete
          await this.delayAsync(this.delay);
        } else {
          console.log(`Coupon ${i + 1} became unavailable`);
        }
      } catch (error) {
        console.error(`Error clipping coupon ${i + 1}:`, error);
      }
    }

    this.isRunning = false;
    console.log(
      `Finished clipping. Clipped ${this.clippedCount} out of ${availableCoupons.length} available coupons`
    );
    this.updateStatus();
  }

  isCouponAvailable(coupon) {
    // Check if coupon button is still clickable and not already clipped
    const text = coupon.textContent?.toLowerCase() || "";
    const ariaLabel = coupon.getAttribute("aria-label")?.toLowerCase() || "";
    const className = coupon.className?.toLowerCase() || "";

    // Skip if button indicates it's already clipped
    if (
      text.includes("clipped") ||
      text.includes("added") ||
      text.includes("saved") ||
      ariaLabel.includes("clipped") ||
      ariaLabel.includes("added") ||
      className.includes("clipped") ||
      className.includes("disabled") ||
      coupon.disabled
    ) {
      return false;
    }

    return true;
  }

  stopClipping() {
    this.isRunning = false;
    console.log("Stopping coupon clipping");
    this.updateStatus();
  }

  updateStatus() {
    // Calculate available coupons
    const coupons = this.findCouponButtons();
    const availableCoupons = coupons.filter((coupon) =>
      this.isCouponAvailable(coupon)
    ).length;

    // Update floating button
    this.updateFloatingButton();

    // Send status update to popup
    chrome.runtime.sendMessage({
      action: "statusUpdate",
      data: {
        isRunning: this.isRunning,
        clippedCount: this.clippedCount,
        totalCoupons: this.totalCoupons,
        availableCoupons: availableCoupons,
      },
    });
  }

  async scrollToLoadAllCoupons() {
    // Scroll to the bottom of the page to load all coupons
    let scrollHeight = document.documentElement.scrollHeight;
    const viewportHeight = window.innerHeight;
    let currentScroll = 0;

    this.isScrolling = true;
    this.updateFloatingButton();
    console.log("Scrolling to load all coupons...");

    // Scroll in chunks to trigger lazy loading
    while (currentScroll < scrollHeight && this.isRunning !== false) {
      currentScroll += viewportHeight * 0.8; // Scroll 80% of viewport height
      window.scrollTo({
        top: currentScroll,
        behavior: "smooth",
      });

      // Wait for content to load
      await this.delayAsync(800);

      // Check if new content loaded (scroll height increased)
      const newScrollHeight = document.documentElement.scrollHeight;
      if (newScrollHeight > scrollHeight) {
        scrollHeight = newScrollHeight;
      }
    }

    // Scroll back to top
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

    await this.delayAsync(1000);
    this.isScrolling = false;
    console.log("Finished scrolling, all coupons should be loaded");
  }

  createFloatingButton() {
    // Remove existing button if it exists
    const existingButton = document.getElementById("wegmans-clipper-btn");
    if (existingButton) {
      existingButton.remove();
    }

    // Create the floating button
    const button = document.createElement("div");
    button.id = "wegmans-clipper-btn";
    button.innerHTML = `
      <div class="clipper-button">
        <div class="clipper-icon">🛒</div>
        <div class="clipper-text">Clip All</div>
        <div class="clipper-status" id="clipper-status">Ready</div>
      </div>
    `;

    // Add styles
    const style = document.createElement("style");
    style.textContent = `
      #wegmans-clipper-btn {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        user-select: none;
      }
      
      .clipper-button {
        background: #ffffff;
        color: #1d1d1f;
        border-radius: 8px;
        padding: 8px 16px;
        cursor: pointer;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        transition: all 0.2s ease;
        min-width: 140px;
        text-align: center;
        border: 1px solid #d1d1d6;
        backdrop-filter: blur(20px);
      }
      
      .clipper-button:hover {
        background: #f5f5f7;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
      }
      
      .clipper-button:active {
        background: #e8e8ed;
        transform: scale(0.98);
      }
      
      .clipper-button.disabled {
        background: #f5f5f7;
        color: #86868b;
        cursor: not-allowed;
        border-color: #d1d1d6;
      }
      
      .clipper-icon {
        font-size: 16px;
        margin-bottom: 2px;
        opacity: 0.8;
      }
      
      .clipper-text {
        font-size: 13px;
        font-weight: 500;
        margin-bottom: 1px;
        letter-spacing: -0.01em;
      }
      
      .clipper-status {
        font-size: 10px;
        opacity: 0.6;
        color: #86868b;
        font-weight: 400;
      }
      
      .clipper-button.running .clipper-status {
        color: #007aff;
        opacity: 0.8;
      }
      
      .clipper-button.completed .clipper-status {
        color: #34c759;
        opacity: 0.8;
      }
      
      .clipper-button.scrolling .clipper-status {
        color: #ff9500;
        opacity: 0.8;
      }
      
      .clipper-button.running .clipper-icon {
        opacity: 1;
      }
      
      .clipper-button.completed .clipper-icon {
        opacity: 1;
      }
      
      .clipper-button.scrolling .clipper-icon {
        opacity: 1;
      }
    `;

    // Add styles to head
    if (!document.getElementById("wegmans-clipper-styles")) {
      style.id = "wegmans-clipper-styles";
      document.head.appendChild(style);
    }

    // Add button to page
    document.body.appendChild(button);

    // Add click event listener
    button.addEventListener("click", () => {
      if (!this.isRunning) {
        this.startClipping();
      } else {
        this.stopClipping();
      }
    });

    console.log("Floating button created");
  }

  updateFloatingButton() {
    const button = document.getElementById("wegmans-clipper-btn");
    const statusElement = document.getElementById("clipper-status");

    if (!button || !statusElement) return;

    // Remove all status classes
    button.classList.remove("disabled", "running", "completed", "scrolling");

    if (this.isScrolling) {
      button.classList.add("scrolling");
      statusElement.textContent = "Loading coupons...";
    } else if (this.isRunning) {
      button.classList.add("running");
      if (this.totalCoupons > 0) {
        statusElement.textContent = `Clipping ${this.clippedCount}/${this.totalCoupons}`;
      } else {
        statusElement.textContent = "Clipping...";
      }
    } else if (this.clippedCount > 0) {
      button.classList.add("completed");
      statusElement.textContent = `Done: ${this.clippedCount}/${this.totalCoupons}`;
    } else {
      statusElement.textContent = "Ready";
    }
  }

  delayAsync(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Initialize the coupon clipper when the page loads
let couponClipper;

// Check if already initialized to prevent duplicate declarations
if (typeof window.wegmansCouponClipperInitialized === "undefined") {
  window.wegmansCouponClipperInitialized = true;

  // Wait for DOM to be ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if (!couponClipper) {
        couponClipper = new WegmansCouponClipper();
      }
    });
  } else {
    if (!couponClipper) {
      couponClipper = new WegmansCouponClipper();
    }
  }
}

// Also initialize when the page is dynamically updated (for SPA)
let lastUrl = location.href;
new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    if (url.includes("/shop/coupons")) {
      setTimeout(() => {
        // Only create new instance if one doesn't exist
        if (!couponClipper) {
          couponClipper = new WegmansCouponClipper();
        } else {
          // Reinitialize existing instance
          couponClipper.init();
        }
      }, 1000);
    } else {
      // Remove button if not on coupons page
      const existingButton = document.getElementById("wegmans-clipper-btn");
      if (existingButton) {
        existingButton.remove();
      }
      // Reset the clipper instance
      couponClipper = null;
    }
  }
}).observe(document, { subtree: true, childList: true });
