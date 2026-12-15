# Pink Baby — Work Status Report

## Completed Website & CMS Updates

- **Header Navigation:** Added “Home” as the first navigation link across both desktop and mobile menus with active page highlighting.
- **Product Pages & Cart:** Removed the “Who is this for?” selector and its required validation, and restored smooth “Add to cart” behavior for in-stock products.
- **Out-of-Stock Display:** Moved the red “Out of stock” badge to the top-left corner of product images without overlapping sale badges or action buttons, and replaced the disabled card button with an active “Read more” button linking to the product page (while keeping unavailable items non-purchasable).
- **Baby-Age Popup & Filtering:** Updated the baby-age popup to appear once per visit and again after 2 hours of inactivity (preselecting any previous choice and never interrupting checkout or order confirmation). Updated age filtering to match both minimum and maximum ages before pagination, reset to page 1 on age changes, and show a clear “No products found for this age” state with a “Reset” option.
- **Checkout & Order Confirmation:** Added mandatory phone number and Terms & Conditions validation, clear required/optional field labels, the used-product returns notice, privacy and terms links, Cash on Delivery notice, “Continue shopping”, clear customer-facing order status and delivery/subtotal wording, and the green “Send Order Details” WhatsApp button after order placement.
- **CMS Promotions & Discount Rules Text Spacing:** Fixed the input handling issue in the Promotional Popups and Discount Rules editors so spaces, percentages, punctuation, and line breaks are preserved while typing, saving, and displaying on the storefront.

## Remaining Work & Pending Client Items

- **Baby-Age Product Mapping (Pending Client Confirmation):** 74 products currently have a minimum age saved without a maximum age (plus 23 products without verified age data). Under active age filters, products without a verified upper age bound are excluded until the client confirms the exact month ranges for each SKU.
- **Review Previously Saved Promotional / Rule Text:** Any existing saved rule or promotion text that lost spaces before this fix (such as `Festival sale40%` in the Discount Rules list) should be reviewed and updated manually with the desired spacing.
- **Optional Store Integrations:** Live card payment processing, automated customer emails, and flat/zone delivery charges remain unconfigured until business credentials and rates are provided.
