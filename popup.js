// Wegmans Coupon Clipper Popup Script
class PopupController {
  constructor() {
    this.isRunning = false;
    this.currentTab = null;

    this.init();
  }

  async init() {
    await this.getCurrentTab();
    this.setupEventListeners();
    this.updateStatus();
    this.checkPageCompatibility();
  }

  async getCurrentTab() {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      this.currentTab = tab;
    } catch (error) {
      console.error("Error getting current tab:", error);
    }
  }

  setupEventListeners() {
    document
      .getElementById("startBtn")
      .addEventListener("click", () => this.startClipping());
    document
      .getElementById("stopBtn")
      .addEventListener("click", () => this.stopClipping());
    document
      .getElementById("settingsBtn")
      .addEventListener("click", () => this.openSettings());

    // Listen for status updates from content script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === "statusUpdate") {
        this.updateStatusDisplay(request.data);
      }
    });
  }

  async startClipping() {
    if (!this.currentTab) {
      this.showError("Unable to access current tab");
      return;
    }

    if (!this.isWegmansCouponsPage()) {
      this.showError("Please navigate to the Wegmans coupons page first");
      return;
    }

    try {
      this.showLoading(true);
      this.hideMessages();

      // Send message to content script to start clipping
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        action: "startClipping",
      });

      if (response && response.success) {
        this.isRunning = true;
        this.updateButtonStates();
        this.showSuccess("Started clipping coupons!");
      } else {
        this.showError(
          "Failed to start clipping. Please refresh the page and try again."
        );
      }
    } catch (error) {
      console.error("Error starting clipping:", error);
      this.showError(
        "Error communicating with the page. Please refresh and try again."
      );
    } finally {
      this.showLoading(false);
    }
  }

  async stopClipping() {
    try {
      if (this.currentTab) {
        await chrome.tabs.sendMessage(this.currentTab.id, {
          action: "stopClipping",
        });
      }

      this.isRunning = false;
      this.updateButtonStates();
      this.showSuccess("Stopped clipping");
    } catch (error) {
      console.error("Error stopping clipping:", error);
    }
  }

  async updateStatus() {
    try {
      if (this.currentTab) {
        const response = await chrome.tabs.sendMessage(this.currentTab.id, {
          action: "getStatus",
        });

        if (response) {
          this.updateStatusDisplay(response);
        }
      }
    } catch (error) {
      // Content script might not be loaded yet, that's okay
      console.log("Content script not ready yet");
    }
  }

  updateStatusDisplay(data) {
    const statusElement = document.getElementById("status");
    const totalCouponsElement = document.getElementById("totalCoupons");
    const availableCouponsElement = document.getElementById("availableCoupons");
    const clippedCountElement = document.getElementById("clippedCount");

    if (data.isRunning) {
      statusElement.textContent = "Clipping...";
      statusElement.style.color = "#ffd700";
    } else if (data.clippedCount > 0) {
      statusElement.textContent = "Completed";
      statusElement.style.color = "#4CAF50";
    } else {
      statusElement.textContent = "Ready";
      statusElement.style.color = "#ffd700";
    }

    totalCouponsElement.textContent = data.totalCoupons || 0;
    availableCouponsElement.textContent =
      data.availableCoupons || data.totalCoupons || 0;
    clippedCountElement.textContent = data.clippedCount || 0;

    this.isRunning = data.isRunning;
    this.updateButtonStates();
  }

  updateButtonStates() {
    const startBtn = document.getElementById("startBtn");
    const stopBtn = document.getElementById("stopBtn");

    if (this.isRunning) {
      startBtn.disabled = true;
      stopBtn.disabled = false;
    } else {
      startBtn.disabled = false;
      stopBtn.disabled = true;
    }
  }

  isWegmansCouponsPage() {
    return (
      this.currentTab &&
      this.currentTab.url &&
      this.currentTab.url.includes("wegmans.com/shop/coupons")
    );
  }

  checkPageCompatibility() {
    if (!this.isWegmansCouponsPage()) {
      this.showError(
        "Please navigate to the Wegmans coupons page to use this extension"
      );
      document.getElementById("startBtn").disabled = true;
    }
  }

  showLoading(show) {
    const loadingElement = document.getElementById("loading");
    loadingElement.style.display = show ? "block" : "none";
  }

  showError(message) {
    const errorElement = document.getElementById("error");
    errorElement.textContent = message;
    errorElement.style.display = "block";

    // Hide after 5 seconds
    setTimeout(() => {
      errorElement.style.display = "none";
    }, 5000);
  }

  showSuccess(message) {
    const successElement = document.getElementById("success");
    successElement.textContent = message;
    successElement.style.display = "block";

    // Hide after 3 seconds
    setTimeout(() => {
      successElement.style.display = "none";
    }, 3000);
  }

  hideMessages() {
    document.getElementById("error").style.display = "none";
    document.getElementById("success").style.display = "none";
  }

  openSettings() {
    // For now, just show a simple settings dialog
    const delay = prompt("Enter delay between clicks (milliseconds):", "300");
    if (delay && !isNaN(delay) && delay > 0) {
      chrome.storage.sync.set({ delay: parseInt(delay) });
      this.showSuccess(`Delay set to ${delay}ms`);
    }
  }
}

// Initialize popup when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  new PopupController();
});
