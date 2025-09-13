// Wegmans Coupon Clipper Background Script
chrome.runtime.onInstalled.addListener(() => {
  console.log("Wegmans Coupon Clipper extension installed");

  // Set default settings
  chrome.storage.sync.set({
    autoClip: false,
    delay: 300,
    notifications: true,
  });
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "statusUpdate") {
    // Store the latest status
    chrome.storage.local.set({
      lastStatus: request.data,
      lastUpdate: Date.now(),
    });

    // Show notification if enabled and clipping is complete
    if (request.data.isRunning === false && request.data.clippedCount > 0) {
      chrome.storage.sync.get(["notifications"], (result) => {
        if (result.notifications !== false && chrome.notifications) {
          chrome.notifications
            .create({
              type: "basic",
              iconUrl: "icons/icon48.png",
              title: "Wegmans Coupon Clipper",
              message: `Successfully clipped ${request.data.clippedCount} out of ${request.data.totalCoupons} coupons!`,
            })
            .catch((error) => {
              console.log("Notification failed:", error);
            });
        }
      });
    }
  }

  sendResponse({ success: true });
});

// Handle tab updates to inject content script on coupon pages
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url) {
    if (tab.url.includes("wegmans.com/shop/coupons")) {
      // Inject content script if not already injected
      chrome.scripting
        .executeScript({
          target: { tabId: tabId },
          files: ["content.js"],
        })
        .catch(() => {
          // Content script might already be injected, ignore error
        });
    }
  }
});

// Handle extension icon click
chrome.action.onClicked.addListener((tab) => {
  if (tab.url && tab.url.includes("wegmans.com/shop/coupons")) {
    // Open popup (handled by manifest action)
  } else {
    // Navigate to coupons page
    chrome.tabs.create({
      url: "https://www.wegmans.com/shop/coupons",
    });
  }
});

// Clean up old data periodically
if (chrome.alarms) {
  chrome.alarms.create("cleanup", { periodInMinutes: 60 });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "cleanup") {
      chrome.storage.local.get(["lastUpdate"], (result) => {
        if (
          result.lastUpdate &&
          Date.now() - result.lastUpdate > 24 * 60 * 60 * 1000
        ) {
          // Remove data older than 24 hours
          chrome.storage.local.remove(["lastStatus", "lastUpdate"]);
        }
      });
    }
  });
}
