# shared

Code used by more than one product. Products copy from here at build time; nothing here is published on its own.

- `vendor/jspdf-2.5.1.umd.min.js`: jsPDF 2.5.1 (MIT), the PDF writer behind Deckwright, the shed plans, Loadsheet and Basis. Loadsheet bundles this copy into its build; the others still load the same version from cdnjs.

Move code here when a second product starts using it, and point both products' builds at it.
