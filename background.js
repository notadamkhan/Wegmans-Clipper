// Wegmans Coupon Clipper Background Script
chrome.runtime.onInstalled.addListener(() => {
  console.log("Wegmans Coupon Clipper extension installed");
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  sendResponse({ success: true });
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
