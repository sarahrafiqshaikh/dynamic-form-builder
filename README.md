# Dynamic Form Builder

A client-side web application for designing customizable forms, importing CSV data, exporting form configurations, and recording submissions locally.

## Overview

The application enables users to create forms without writing HTML for each field. Users configure field labels, input types and validation requirements, generate an interactive form, and save form definitions and submissions in their browser.

## Features

- Add, remove and configure form fields dynamically.
- Choose string, number, date, phone, dropdown and Boolean input types.
- Mark fields as required and validate submitted values.
- Import CSV records, automatically create fields from column headers, and preview imported data.
- Export form configurations in JSON or XML.
- Save and reload form definitions with browser LocalStorage.
- Record and display the ten most recent submissions.

## Technologies

- HTML5
- CSS3
- JavaScript
- JSON and XML
- CSV
- Browser LocalStorage and File API

## Running the project

1. Clone or download the repository.
2. Open the project folder in Visual Studio Code.
3. Launch `index.html` using the Live Server extension or another local static server.

Alternatively, if Python is installed, run:

```bash
python -m http.server 8000
```

Open http://localhost:8000 in a browser. No backend, database server, or external dependencies are required.

## Trying the application

- Enter a form title and click **Add Row**.
- Specify a field name, type and whether it is mandatory.
- Click **Generate Form** to create the form and download its JSON configuration.
- Enter values and click **Save** to record a submission.
- Use **Load Form** to reopen a locally saved form.
- Use the **Import CSV** option and select `sample-data.csv` to try automatic field creation.

## Repository structure

- `index.html` — user interface.
- `styles.css` — original styling with a small feedback visibility adjustment.
- `script.js` — form creation, validation, import/export and local persistence.
- `sample-data.csv` — synthetic demonstration data.

## Limitations

The application is a browser-based prototype. LocalStorage is specific to the browser and site, and may be cleared by the user. It does not offer shared server storage, authentication, or encrypted storage. Do not enter confidential information. JSON/XML export is supported; loading a form uses the saved local browser definitions rather than importing external JSON/XML files.

## Repository preparation

The original interface and functionality were retained. Filenames were cleaned up and targeted fixes were made to XML saving, CSV parsing, text escaping and form feedback. The original sample text dataset had no documented source, so a neutral synthetic sample CSV was added for public demonstration instead.
