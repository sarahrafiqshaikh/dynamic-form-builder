// Escape text before inserting it into HTML or XML markup.
function escapeMarkup(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
    }[character]));
}

function requireUniqueFields(fields) {
    if (new Set(fields.map(field => field.name)).size !== fields.length) {
        throw new Error('Field names must be unique');
    }
}

// Parse comma-separated records, including quoted commas, escaped quotes and multiline fields.
function parseCSVRows(csv) {
    csv = csv.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < csv.length; i++) {
        const ch = csv[i];
        if (quoted) {
            if (ch === '"' && csv[i + 1] === '"') { cell += '"'; i++; }
            else if (ch === '"') quoted = false;
            else cell += ch;
        } else if (ch === '"' && cell === '') {
            quoted = true;
        } else if (ch === ',') {
            row.push(cell); cell = '';
        } else if (ch === '\r' || ch === '\n') {
            if (ch === '\r' && csv[i + 1] === '\n') i++;
            row.push(cell); rows.push(row); row = []; cell = '';
        } else {
            cell += ch;
        }
    }
    if (quoted) throw new Error('CSV contains an unclosed quotation mark');
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(record => record.some(value => value.trim() !== ''));
}

// Global variables to store form data
let forms = Object.assign(Object.create(null), JSON.parse(localStorage.getItem('forms') || '{}'));
let submissions = Object.assign(Object.create(null), JSON.parse(localStorage.getItem('submissions') || '{}'));
let currentForm = null;
let csvData = null;

// Initializing the application
window.onload = function() {
    try {
        updateExistingFormsDropdown();
    } catch (error) {
        handleError('Failed to initialize application', error);
    }
};

// Handle CSV file upload
function handleCSVUpload(input) {
    const file = input.files[0];
    if (file) {
        document.getElementById('csvFilename').textContent = file.name;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            const text = e.target.result;
            parseCSVData(text);
        };
        reader.readAsText(file);
    }
}

// Parse CSV data
function parseCSVData(csv) {
    try {
        const records = parseCSVRows(csv);
        if (records.length === 0) throw new Error('CSV is empty');
        const headers = records.shift().map(header => header.trim());
        if (headers.some(header => !header) || new Set(headers).size !== headers.length) {
            throw new Error('CSV headers must be nonempty and unique');
        }
        const data = records.map((values, index) => {
            if (values.length !== headers.length) throw new Error('Column count mismatch on data row ' + (index + 1));
            const row = Object.create(null);
            headers.forEach((header, column) => { row[header] = values[column]; });
            return row;
        });

        csvData = {
            headers: headers,
            data: data
        };
        
        // Create form fields based on CSV headers
        createFormFromCSV();
        
        // Show CSV preview
        showCSVPreview();
        
        showMessage('CSV file imported successfully!', 'success');
    } catch (error) {
        handleError('Failed to parse CSV file', error);
    }
}

// Create form fields from CSV headers
function createFormFromCSV() {
    if (!csvData) return;
    
    const formTitle = document.getElementById('formTitle');
    if (!formTitle.value) {
        formTitle.value = 'CSV Import Form';
    }
    
    const tbody = document.querySelector('#fieldTable tbody');
    tbody.innerHTML = '';
    
    csvData.headers.forEach(header => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="text" class="field-name" value="${escapeMarkup(header)}" required></td>
            <td>
                <select class="field-type" onchange="toggleOptionsField(this)">
                    <option value="String">String</option>
                    <option value="Number">Number</option>
                    <option value="Date">Date</option>
                    <option value="Phone">Phone Number</option>
                    <option value="Dropdown">Dropdown</option>
                    <option value="Boolean">True/False</option>
                </select>
            </td>
            <td><input type="checkbox" class="field-mandatory" onchange="updateMandatoryStyle(this)"></td>
            <td><input type="text" class="field-options" disabled placeholder="Comma separated values"></td>
            <td><button class="delete-btn" onclick="deleteRow(this)">Delete</button></td>
        `;
        tbody.appendChild(row);
    });
    
    // Save CSV data to forms object
    forms[formTitle.value] = {
        type: 'csv',
        headers: csvData.headers,
        data: csvData.data
    };
    localStorage.setItem('forms', JSON.stringify(forms));
    updateExistingFormsDropdown();
}

// Show CSV preview
function showCSVPreview() {
    if (!csvData) return;
    
    const preview = document.getElementById('csvPreview');
    const table = document.getElementById('csvTable');
    preview.classList.remove('hidden');
    
    let html = '<thead><tr>';
    csvData.headers.forEach(header => {
        html += `<th>${escapeMarkup(header)}</th>`;
    });
    html += '</tr></thead><tbody>';
    
    csvData.data.forEach(row => {
        html += '<tr>';
        csvData.headers.forEach(header => {
            html += `<td>${escapeMarkup(row[header])}</td>`;
        });
        html += '</tr>';
    });
    
    html += '</tbody>';
    table.innerHTML = html;
}

// Toggle save options dropdown
function toggleSaveOptions() {
    const saveOptions = document.getElementById('saveOptions');
    saveOptions.classList.toggle('hidden');
}

// Close save options when clicking outside
document.addEventListener('click', function(event) {
    const saveDropdown = document.querySelector('.save-dropdown');
    const saveOptions = document.getElementById('saveOptions');
    
    if (!saveDropdown.contains(event.target)) {
        saveOptions.classList.add('hidden');
    }
});

// Error handling function
function handleError(message, error) {
    console.error(error);
    showMessage(`${message}: ${error.message}`, 'error');
}

// Add a new row to the field table
function addRow() {
    try {
        const tbody = document.querySelector('#fieldTable tbody');
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="text" class="field-name" required></td>
            <td>
                <select class="field-type" onchange="toggleOptionsField(this)">
                    <option value="String">String</option>
                    <option value="Number">Number</option>
                    <option value="Dropdown">Dropdown</option>
                    <option value="Boolean">True/False</option>
                    <option value="Date">Date</option>
                    <option value="Phone">Phone Number</option>
                </select>
            </td>
            <td><input type="checkbox" class="field-mandatory" onchange="updateMandatoryStyle(this)"></td>
            <td><input type="text" class="field-options" disabled placeholder="Comma separated values"></td>
            <td><button class="delete-btn" onclick="deleteRow(this)">Delete</button></td>
        `;
        tbody.appendChild(row);
    } catch (error) {
        handleError('Failed to add new row', error);
    }
}

// For mandatory field styling
function updateMandatoryStyle(checkbox) {
    const row = checkbox.closest('tr');
    const nameInput = row.querySelector('.field-name');
    if (checkbox.checked) {
        nameInput.classList.add('mandatory-field');
    } else {
        nameInput.classList.remove('mandatory-field');
    }
}

// validateField function 
function validateField(input, type) {
    const value = input.value.trim();
    
    if (input.required) {
        if (!value) {
            throw new Error(`${input.name} is required`);
        }
        
        if ((type === 'Dropdown' || type === 'Boolean') && value === '') {
            throw new Error(`Please select a value for ${input.name}`);
        }
    }

    switch (type) {
        case 'Number':
            if (value && isNaN(value)) {
                throw new Error(`${input.name} must be a valid number`);
            }
            break;
        case 'Date':
            if (value && isNaN(Date.parse(value))) {
                throw new Error(`${input.name} must be a valid date`);
            }
            break;
        case 'Phone':
            const phoneRegex = /^\+?[\d\s-]{10,}$/;
            if (value && !phoneRegex.test(value)) {
                throw new Error(`${input.name} must be a valid phone number`);
            }
            break;
        case 'Dropdown':
            if (input.required && (!value || value === '-- Select an option --')) {
                throw new Error(`Please select a value for ${input.name}`);
            }
            break;
        case 'Boolean':
            if (input.required && (!value || value === '-- Select True/False --')) {
                throw new Error(`Please select True or False for ${input.name}`);
            }
            break;
    }
    return true;
}

function toggleOptionsField(select) {
    try {
        const optionsField = select.parentElement.nextElementSibling.nextElementSibling.querySelector('.field-options');
        optionsField.disabled = select.value !== 'Dropdown';
        if (select.value === 'Dropdown') {
            optionsField.required = true;
        }
    } catch (error) {
        handleError('Failed to toggle options field', error);
    }
}

// Delete a row from the field table
function deleteRow(button) {
    button.closest('tr').remove();
}
// Save form configuration as JSON
function saveJSON() {
    try {
        const formTitle = document.getElementById('formTitle').value.trim();
        if (!formTitle) {
            throw new Error('Please enter a form title');
        }

        const fields = [];
        const rows = document.querySelectorAll('#fieldTable tbody tr');
        
        if (rows.length === 0) {
            throw new Error('Please add at least one field');
        }

        for (const row of rows) {
            const name = row.querySelector('.field-name').value.trim();
            const type = row.querySelector('.field-type').value;
            const mandatory = row.querySelector('.field-mandatory').checked;
            const options = row.querySelector('.field-options').value.split(',').map(opt => opt.trim()).filter(opt => opt);

            if (!name) {
                throw new Error('Please fill in all field names');
            }

            if (type === 'Dropdown' && options.length === 0) {
                throw new Error('Please provide options for dropdown fields');
            }

            fields.push({ name, type, mandatory, options });
        }

        requireUniqueFields(fields);
        forms[formTitle] = fields;
        localStorage.setItem('forms', JSON.stringify(forms));

        const formData = {
            title: formTitle,
            fields: fields,
            createdAt: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(formData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${formTitle.toLowerCase().replace(/\s+/g, '-')}-form.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showMessage('Form saved successfully!', 'success');
        updateExistingFormsDropdown();
    } catch (error) {
        handleError('Failed to save form', error);
    }
}

// New function to save form as XML
function saveXML() {
    try {
        const formTitle = document.getElementById('formTitle').value.trim();
        if (!formTitle) {
            throw new Error('Please enter a form title');
        }

        const fields = [];
        const rows = document.querySelectorAll('#fieldTable tbody tr');
        
        if (rows.length === 0) {
            throw new Error('Please add at least one field');
        }

        let xmlContent = '<?xml version="1.0" encoding="UTF-8"?>\n';
        xmlContent += '<form>\n';
        xmlContent += `  <title>${escapeMarkup(formTitle)}</title>\n`;
        xmlContent += '  <fields>\n';

        rows.forEach(row => {
            const name = row.querySelector('.field-name').value.trim();
            const type = row.querySelector('.field-type').value;
            const mandatory = row.querySelector('.field-mandatory').checked;
            const options = row.querySelector('.field-options').value.split(',').map(opt => opt.trim()).filter(opt => opt);

            if (!name) {
                throw new Error('Please fill in all field names');
            }

            if (type === 'Dropdown' && options.length === 0) {
                throw new Error('Please provide options for dropdown fields');
            }

            fields.push({ name, type, mandatory, options });
            xmlContent += '    <field>\n';
            xmlContent += `      <name>${escapeMarkup(name)}</name>\n`;
            xmlContent += `      <type>${type}</type>\n`;
            xmlContent += `      <mandatory>${mandatory}</mandatory>\n`;
            
            if (options.length > 0) {
                xmlContent += '      <options>\n';
                options.forEach(option => {
                    xmlContent += `        <option>${escapeMarkup(option)}</option>\n`;
                });
                xmlContent += '      </options>\n';
            }
            
            xmlContent += '    </field>\n';
        });

        requireUniqueFields(fields);
        xmlContent += '  </fields>\n';
        xmlContent += `  <createdAt>${new Date().toISOString()}</createdAt>\n`;
        xmlContent += '</form>';

        const blob = new Blob([xmlContent], { type: 'application/xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${formTitle.toLowerCase().replace(/\s+/g, '-')}-form.xml`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        requireUniqueFields(fields);
        forms[formTitle] = fields;
        localStorage.setItem('forms', JSON.stringify(forms));
        
        showMessage('Form saved successfully!', 'success');
        updateExistingFormsDropdown();
    } catch (error) {
        handleError('Failed to save form', error);
    }
}
function generateForm() {
    try {
        const formTitle = document.getElementById('formTitle').value.trim();
        if (!formTitle) {
            throw new Error('Please enter a form title');
        }

        // First save the form configuration
        const fields = [];
        const rows = document.querySelectorAll('#fieldTable tbody tr');
        
        if (rows.length === 0) {
            throw new Error('Please add at least one field');
        }

        let hasErrors = false;
        let errorMessages = [];

        // Validate all fields first
        rows.forEach((row, index) => {
            const name = row.querySelector('.field-name').value.trim();
            const type = row.querySelector('.field-type').value;
            const mandatory = row.querySelector('.field-mandatory').checked;
            const options = row.querySelector('.field-options').value.split(',').map(opt => opt.trim()).filter(opt => opt);

            try {
                if (!name) {
                    throw new Error(`Field #${index + 1}: Name is required`);
                }

                if (type === 'Dropdown' && options.length === 0) {
                    throw new Error(`Field "${name}": Please provide options for dropdown`);
                }

                fields.push({ name, type, mandatory, options });
            } catch (error) {
                hasErrors = true;
                errorMessages.push(error.message);
            }
        });

        // If there are validation errors, show them and stop
        if (hasErrors) {
            const errorMessage = `Please fix the following issues:\n${errorMessages.join('\n')}`;
            showMessage(errorMessage, 'error');
            return;
        }

        // Save to forms object and localStorage
        requireUniqueFields(fields);
        forms[formTitle] = fields;
        localStorage.setItem('forms', JSON.stringify(forms));

        // Create and save JSON file
        const formData = {
            title: formTitle,
            fields: fields,
            createdAt: new Date().toISOString()
        };

        // Create and trigger download of JSON file
        const blob = new Blob([JSON.stringify(formData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${formTitle.toLowerCase().replace(/\s+/g, '-')}-form.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        // Now proceed with form generation
        currentForm = formTitle;
        document.getElementById('formCreator').classList.add('hidden');
        document.getElementById('generatedForm').classList.remove('hidden');
        document.getElementById('generatedFormTitle').textContent = formTitle;

        const formFields = document.getElementById('formFields');
        formFields.innerHTML = '';

        fields.forEach(field => {
            const fieldDiv = document.createElement('div');
            fieldDiv.className = 'form-group';
            
            const label = document.createElement('label');
            label.textContent = field.name;
            if (field.mandatory) {
                label.classList.add('mandatory-label');
            }
            fieldDiv.appendChild(label);

            let input;
            switch (field.type) {
                case 'Dropdown':
                    input = document.createElement('select');
                    // Adding blank default option
                    const defaultOption = document.createElement('option');
                    defaultOption.value = '';
                    defaultOption.textContent = '-- Select an option --';
                    input.appendChild(defaultOption);
                    
                    field.options.forEach(option => {
                        const opt = document.createElement('option');
                        opt.value = option;
                        opt.textContent = option;
                        input.appendChild(opt);
                    });
                    break;
                case 'Boolean':
                    input = document.createElement('select');
                    // Adding blank default option for Boolean
                    const defaultBoolOption = document.createElement('option');
                    defaultBoolOption.value = '';
                    defaultBoolOption.textContent = '-- Select True/False --';
                    input.appendChild(defaultBoolOption);
                    
                    ['True', 'False'].forEach(option => {
                        const opt = document.createElement('option');
                        opt.value = option;
                        opt.textContent = option;
                        input.appendChild(opt);
                    });
                    break;
                default:
                    input = document.createElement('input');
                    input.type = ({ String: 'text', Phone: 'tel', Number: 'number', Date: 'date' })[field.type] || 'text';
            }

            input.required = field.mandatory;
            input.name = field.name;
            input.setAttribute('data-type', field.type);
            
            if (field.mandatory) {
                input.classList.add('mandatory-input');
            }
            
            // Add validation event listeners
            input.addEventListener('input', function() {
                try {
                    validateField(this, field.type);
                    this.classList.remove('invalid-input');
                    this.title = '';
                } catch (error) {
                    this.classList.add('invalid-input');
                    this.title = error.message;
                }
            });

            // Adding change event listener specifically for dropdowns
            if (field.type === 'Dropdown' || field.type === 'Boolean') {
                input.addEventListener('change', function() {
                    try {
                        validateField(this, field.type);
                        this.classList.remove('invalid-input');
                        this.title = '';
                    } catch (error) {
                        this.classList.add('invalid-input');
                        this.title = error.message;
                    }
                });
            }

            fieldDiv.appendChild(input);
            formFields.appendChild(fieldDiv);
        });

        showLastSubmissions();
        showMessage('Form saved and generated successfully!', 'success');
        updateExistingFormsDropdown();
    } catch (error) {
        handleError('Failed to generate form', error);
    }
}

// Save form submission data
function saveFormData() {
    try {
        const formData = Object.create(null);
        const inputs = document.querySelectorAll('#formFields input, #formFields select');
        let hasErrors = false;
        let errorMessages = [];
        
        // First clear any existing error states
        inputs.forEach(input => {
            input.classList.remove('invalid-input');
            const label = input.parentElement.querySelector('label');
            if (label.querySelector('.error-text')) {
                label.removeChild(label.querySelector('.error-text'));
            }
        });

        // Validate each field and collect errors
        inputs.forEach(input => {
            try {
                validateField(input, input.getAttribute('data-type'));
                formData[input.name] = input.value;
            } catch (error) {
                hasErrors = true;
                errorMessages.push(error.message);
                
                // Adding visual error indication
                input.classList.add('invalid-input');
                
                // Adding error message under the field
                const label = input.parentElement.querySelector('label');
                const errorSpan = document.createElement('span');
                errorSpan.className = 'error-text';
                errorSpan.textContent = error.message;
                label.appendChild(errorSpan);
            }
        });

        // If there are any errors, show them and stop form submission
        if (hasErrors) {
            const errorMessage = `Please fix the following errors:\n${errorMessages.join('\n')}`;
            showMessage(errorMessage, 'error');
            return;
        }

        // If no errors, proceed with saving
        if (!submissions[currentForm]) {
            submissions[currentForm] = [];
        }
        
        submissions[currentForm].unshift(formData);
        localStorage.setItem('submissions', JSON.stringify(submissions));
        showMessage('Form data saved successfully!', 'success');
        showLastSubmissions();
        
        // Reset form after successful submission
        inputs.forEach(input => {
            input.value = '';
            input.classList.remove('invalid-input');
        });
    } catch (error) {
        handleError('Failed to save form data', error);
    }
}
// Show last 10 submissions
function showLastSubmissions() {
    const submissionsTable = document.getElementById('submissionsTable');
    const formSubmissions = submissions[currentForm] || [];
    
    if (formSubmissions.length === 0) {
        submissionsTable.innerHTML = '<p>No submissions yet</p>';
        return;
    }

    let html = '<h3>Last 10 Submissions</h3><table>';
    const fields = Object.keys(formSubmissions[0]);
    
    // Header
    html += '<tr>' + fields.map(field => `<th>${escapeMarkup(field)}</th>`).join('') + '</tr>';
    
    // Data
    formSubmissions.slice(0, 10).forEach(submission => {
        html += '<tr>' + fields.map(field => `<td>${escapeMarkup(submission[field])}</td>`).join('') + '</tr>';
    });
    
    html += '</table>';
    submissionsTable.innerHTML = html;
}

// Update dropdown of existing forms when new files got saved 
function updateExistingFormsDropdown() {
    const select = document.getElementById('existingForms');
    select.innerHTML = '<option value="">Select existing form:</option>';
    Object.keys(forms).forEach(formTitle => {
        const option = document.createElement('option');
        option.value = formTitle;
        option.textContent = formTitle;
        select.appendChild(option);
    });
}
// Show load form screen
function showLoadScreen() {
    document.getElementById('formCreator').classList.add('hidden');
    document.getElementById('loadForm').classList.remove('hidden');
}

// Go back to form creator
function cancelLoad() {
    document.getElementById('loadForm').classList.add('hidden');
    document.getElementById('formCreator').classList.remove('hidden');
}

function goBack() {
    document.getElementById('generatedForm').classList.add('hidden');
    document.getElementById('formCreator').classList.remove('hidden');
}

// Show message to user
function showMessage(text, type) {
    const messageDiv = document.getElementById('message');
    messageDiv.textContent = text;
    messageDiv.className = `message ${type}`;
    messageDiv.classList.remove('hidden');
    
    // For error messages, keep them visible longer
    if (type === 'error') {
        setTimeout(() => messageDiv.classList.add('hidden'), 5000); // 5 seconds for errors
    } else {
        setTimeout(() => messageDiv.classList.add('hidden'), 3000); // 3 seconds for other messages
    }
}

// loadExistingForm function also to handle CSV forms
function loadExistingForm() {
    const formTitle = document.getElementById('existingForms').value;
    if (!formTitle) {
        showMessage('Please select a form', 'error');
        return;
    }

    const form = forms[formTitle];
    document.getElementById('formTitle').value = formTitle;
    const tbody = document.querySelector('#fieldTable tbody');
    tbody.innerHTML = '';

    if (form.type === 'csv') {
        // Load CSV data
        csvData = {
            headers: form.headers,
            data: form.data
        };
        createFormFromCSV();
        showCSVPreview();
    } else {
        csvData = null;
        document.getElementById('csvPreview').classList.add('hidden');
        // Load regular form fields
        form.forEach(field => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><input type="text" class="field-name" value="${escapeMarkup(field.name)}" required></td>
                <td>
                    <select class="field-type" onchange="toggleOptionsField(this)">
                        <option value="String" ${field.type === 'String' ? 'selected' : ''}>String</option>
                        <option value="Number" ${field.type === 'Number' ? 'selected' : ''}>Number</option>
                        <option value="Dropdown" ${field.type === 'Dropdown' ? 'selected' : ''}>Dropdown</option>
                        <option value="Boolean" ${field.type === 'Boolean' ? 'selected' : ''}>True/False</option>
                        <option value="Date" ${field.type === 'Date' ? 'selected' : ''}>Date</option>
                        <option value="Phone" ${field.type === 'Phone' ? 'selected' : ''}>Phone Number</option>
                    </select>
                </td>
                <td><input type="checkbox" class="field-mandatory" ${field.mandatory ? 'checked' : ''}></td>
                <td><input type="text" class="field-options" ${field.type !== 'Dropdown' ? 'disabled' : ''} value="${escapeMarkup(field.options ? field.options.join(', ') : '')}"></td>
                <td><button class="delete-btn" onclick="deleteRow(this)">Delete</button></td>
            `;
            tbody.appendChild(row);
        });
    }

    document.getElementById('loadForm').classList.add('hidden');
    document.getElementById('formCreator').classList.remove('hidden');
}