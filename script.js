// ========================================
// NESTEAD PROPERTIES - WhatsApp Style Chat
// FIXED PRODUCTION VERSION - Robust JSON Handling
// ========================================

// Supabase Configuration
const SUPABASE_CONFIG = {
    URL: 'https://ebnelmjtssepwoodrqwl.supabase.co',
    ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVibmVsbWp0c3NlcHdvb2RycXdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYxNjE4NDksImV4cCI6MjA4MTczNzg0OX0.saHtHrsjqmjhcJXBeXHHRVydgN0i6crR4Un5WkwRDBs'
};

// n8n Configuration
const CONFIG = {
    WEBHOOK_URL: 'https://unwinking-cristy-nonresponsibly.ngrok-free.dev/webhook/535dfea7-e948-4f67-8240-03d0138fc304/chat',
    SESSION_DURATION: 24 * 60 * 60 * 1000,
    REQUEST_TIMEOUT: 90000
};

// Initialize Supabase
var supabaseClient = null;

// State
let sessionId = getOrCreateSessionId();
let isProcessing = false;
let allProperties = [];
let selectedPropertyId = null;

// DOM Elements
const messagesWrapper = document.getElementById('messagesWrapper');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const messagesContainer = document.getElementById('messagesContainer');

// ========================================
// ROBUST JSON PARSER (NEW)
// ========================================

function parseAIResponse(rawData) {
    console.log('📥 RAW DATA TYPE:', typeof rawData);
    console.log('📥 RAW DATA:', rawData);
    
    let response = '';
    let properties = [];
    
    try {
        // STEP 1: Handle if data is already a string (most common issue)
        let dataObj = rawData;
        
        if (typeof rawData === 'string') {
            console.log('⚠️ Data is STRING, attempting parse...');
            // Remove markdown code blocks
            let cleaned = rawData
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .replace(/^json\s*/g, '')
                .trim();
            
            try {
                dataObj = JSON.parse(cleaned);
                console.log('✅ Successfully parsed string to object');
            } catch (e) {
                console.warn('⚠️ Not valid JSON, treating as text');
                return { response: rawData, properties: [] };
            }
        }
        
        // STEP 2: Handle array wrapper
        if (Array.isArray(dataObj)) {
            console.log('📦 Data is ARRAY, extracting first item');
            dataObj = dataObj[0] || {};
        }
        
        // STEP 3: Extract response and properties
        if (dataObj && typeof dataObj === 'object') {
            response = dataObj.response || '';
            properties = Array.isArray(dataObj.properties) ? dataObj.properties : [];
            
            // STEP 4: Handle double-encoded response field (CRITICAL FIX)
            if (typeof response === 'string' && response.trim().startsWith('{')) {
                console.log('🔍 DOUBLE-ENCODED JSON DETECTED IN RESPONSE!');
                try {
                    const innerParsed = JSON.parse(response);
                    console.log('✅ Parsed inner JSON:', innerParsed);
                    
                    if (innerParsed && typeof innerParsed === 'object') {
                        response = innerParsed.response || '';
                        if (Array.isArray(innerParsed.properties)) {
                            properties = innerParsed.properties;
                        }
                    }
                } catch (e) {
                    console.warn('⚠️ Inner JSON parse failed:', e);
                }
            }
        }
        
        console.log('✅ FINAL EXTRACTED:');
        console.log('   - Response:', response);
        console.log('   - Properties count:', properties.length);
        
        return { response, properties };
        
    } catch (error) {
        console.error('❌ Parse error:', error);
        return { response: '', properties: [] };
    }
}

// ========================================
// Initialization
// ========================================

function initializeSupabase() {
    try {
        if (window.supabase && window.supabase.createClient) {
            supabaseClient = window.supabase.createClient(SUPABASE_CONFIG.URL, SUPABASE_CONFIG.ANON_KEY);
            console.log('✅ Supabase initialized');
            return true;
        }
        console.error('❌ Supabase library not loaded');
        return false;
    } catch (error) {
        console.error('❌ Supabase initialization error:', error);
        return false;
    }
}

async function loadAllApartments() {
    try {
        if (!supabaseClient && !initializeSupabase()) {
            throw new Error('Supabase not initialized');
        }

        const { data, error } = await supabaseClient
            .from('Apartments for rent in Kenya')
            .select('*')
            .order('price_monthly', { ascending: true });

        if (error) throw error;

        allProperties = data || [];
        console.log(`✅ Loaded ${allProperties.length} apartments`);
        return allProperties;
    } catch (error) {
        console.error('❌ Error loading apartments:', error);
        addAIMessage("I'm having trouble loading property data. Please refresh the page.");
        return [];
    }
}

// ========================================
// Session Management
// ========================================

function getOrCreateSessionId() {
    let stored = localStorage.getItem('nesteadSessionId');
    const timestamp = localStorage.getItem('nesteadTimestamp');
    const now = Date.now();
    
    if (stored && timestamp && (now - parseInt(timestamp)) < CONFIG.SESSION_DURATION) {
        return stored;
    }
    
    const newId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('nesteadSessionId', newId);
    localStorage.setItem('nesteadTimestamp', now.toString());
    return newId;
}

function resetConversation() {
    if (confirm('Start a new conversation? This will clear your chat history.')) {
        sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('nesteadSessionId', sessionId);
        localStorage.setItem('nesteadTimestamp', Date.now().toString());
        
        messagesWrapper.innerHTML = '<div class="date-divider"><span>Today</span></div>';
        selectedPropertyId = null;
        
        setTimeout(() => {
            addAIMessage("Hello! I'm your NESTEAD Properties AI Assistant. I'm here to help you find your perfect home in Nairobi. What are you looking for?");
        }, 500);
    }
}

// ========================================
// Message Functions
// ========================================

function addUserMessage(text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message user';
    
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
        <div class="message-bubble">
            <div class="message-text">${sanitizeHTML(text)}</div>
            <div class="message-time">${time}</div>
        </div>
    `;
    
    messagesWrapper.appendChild(messageDiv);
    scrollToBottom();
}

function addAIMessage(text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message ai';
    
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
        <div class="message-bubble">
            <div class="message-text">${sanitizeHTML(text)}</div>
            <div class="message-time">${time}</div>
        </div>
    `;
    
    messagesWrapper.appendChild(messageDiv);
    scrollToBottom();
}

function addTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message ai typing-message';
    typingDiv.id = 'typingIndicator';
    
    typingDiv.innerHTML = `
        <div class="message-bubble typing-indicator">
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
        </div>
    `;
    
    messagesWrapper.appendChild(typingDiv);
    scrollToBottom();
}

function removeTypingIndicator() {
    const typing = document.getElementById('typingIndicator');
    if (typing) typing.remove();
}

function sanitizeHTML(str) {
    const temp = document.createElement('div');
    temp.textContent = str;
    return temp.innerHTML;
}

function scrollToBottom() {
    setTimeout(() => {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }, 100);
}

// ========================================
// PHONE NUMBER FORMATTING (KENYA)
// ========================================

function formatWhatsAppNumber(raw) {
    if (!raw) return null;
    
    let phone = raw.toString().replace(/\D/g, '');
    
    if (phone === '255000000000' || phone === '254000000000' || phone.includes('000000')) {
        return null;
    }
    
    if (phone.length === 9 && phone.startsWith('7')) {
        phone = '254' + phone;
    } else if (phone.length === 10 && phone.startsWith('07')) {
        phone = '254' + phone.substring(1);
    } else if (phone.startsWith('+254')) {
        phone = phone.substring(1);
    }
    
    if (!phone.startsWith('254') || phone.length !== 12) {
        return null;
    }
    
    const mobilePrefix = phone.substring(3, 4);
    if (mobilePrefix !== '7') {
        return null;
    }
    
    return phone;
}

function addPropertyCarousel(properties) {
    if (!properties || properties.length === 0) {
        console.warn('No properties to display');
        return;
    }

    const carouselDiv = document.createElement('div');
    carouselDiv.className = 'message ai';
    
    const propertyCards = properties.map(prop => createPropertyCard(prop)).join('');
    
    carouselDiv.innerHTML = `
        <div class="message-bubble" style="max-width: 95%; padding: 1rem;">
            <div class="properties-carousel-wrapper">
                <div class="carousel-header">
                    <i class="fas fa-home"></i> ${properties.length} ${properties.length === 1 ? 'Property' : 'Properties'} Found
                </div>
                <div class="properties-carousel">
                    ${propertyCards}
                </div>
            </div>
        </div>
    `;
    
    messagesWrapper.appendChild(carouselDiv);
    scrollToBottom();
    
    improvePropertyCardScroll();
}

function createPropertyCard(property) {
    const price = parseFloat(property.price_monthly) || 0;
    const bedrooms = parseInt(property.bedrooms) || 0;
    const bathrooms = parseFloat(property.bathrooms) || 0;
    
    let formattedPrice = 'Contact for price';
    if (price > 0) {
        formattedPrice = `KES ${price.toLocaleString()}/mo`;
    }
    
    let badgeClass = 'badge-standard';
    let badgeText = 'Standard';
    if (price <= 20000) {
        badgeClass = 'badge-budget';
        badgeText = 'Budget';
    } else if (price <= 50000) {
        badgeClass = 'badge-value';
        badgeText = 'Great Value';
    } else if (price > 80000) {
        badgeClass = 'badge-premium';
        badgeText = 'Premium';
    }
    
    let imageUrl = property.primary_image_url || '';
    if (imageUrl.includes('unsplash.com/photos/')) {
        const photoId = imageUrl.split('/').pop().split('-').pop();
        imageUrl = `https://images.unsplash.com/photo-${photoId}?w=500&h=300&fit=crop`;
    }
    
    if (!imageUrl.startsWith('https://images.unsplash.com')) {
        imageUrl = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=500&h=300&fit=crop';
    }
    
    const agentPhone = formatWhatsAppNumber(property.agent_contact);
    const agentName = property.agent_name || 'Agent';
    const hasValidPhone = agentPhone !== null;
    
    return `
        <div class="property-card" data-property-id="${property.property_id}">
            <div class="property-image" style="background-image: url('${imageUrl}');">
                <div class="property-badge ${badgeClass}">${badgeText}</div>
            </div>
            <div class="property-info">
                <div class="property-title">${sanitizeHTML(property.title || 'Apartment')}</div>
                <div class="property-location">
                    <i class="fas fa-map-marker-alt"></i>
                    ${sanitizeHTML(property.neighborhood || 'Nairobi')}
                </div>
                <div class="property-features">
                    <span><i class="fas fa-bed"></i> ${bedrooms} Bed</span>
                    <span><i class="fas fa-bath"></i> ${bathrooms} Bath</span>
                </div>
                <div class="property-price">${formattedPrice}</div>
                <div class="property-actions">
                    <button class="details-btn" onclick="showPropertyDetails('${property.property_id}')">
                        <i class="fas fa-info-circle"></i> Details
                    </button>
                    ${hasValidPhone ? `
                        <button class="whatsapp-btn" onclick="contactAgent('${agentPhone}', '${agentName.replace(/'/g, "\\'")}', '${(property.title || '').replace(/'/g, "\\'")}')">
                            <i class="fab fa-whatsapp"></i> WhatsApp
                        </button>
                    ` : `
                        <button class="whatsapp-btn" style="opacity: 0.5; cursor: not-allowed;" disabled title="Contact not available">
                            <i class="fab fa-whatsapp"></i> Contact
                        </button>
                    `}
                </div>
            </div>
        </div>
    `;
}

function showPropertyDetails(propertyId) {
    const property = allProperties.find(p => p.property_id === propertyId);
    if (!property) {
        console.error('Property not found:', propertyId);
        return;
    }
    
    selectedPropertyId = propertyId;
    document.querySelectorAll('.property-card').forEach(card => {
        card.classList.remove('selected');
    });
    const selectedCard = document.querySelector(`[data-property-id="${propertyId}"]`);
    if (selectedCard) {
        selectedCard.classList.add('selected');
        selectedCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    
    addUserMessage(`Tell me more about ${property.title}`);
    addTypingIndicator();
    
    setTimeout(() => {
        removeTypingIndicator();
        addPropertyDetailsExpanded(property);
        
        const petText = property.pet_friendly === 'yes' ? ' It is pet-friendly.' : '';
        const noiseText = property.noise_level === 'quiet' ? ' The area is quiet and peaceful.' : '';
        addAIMessage(`Here are the complete details for ${property.title}. This property is located in ${property.neighborhood} and features ${property.bedrooms} bedroom(s).${petText}${noiseText} Would you like to contact the agent?`);
    }, 1500);
}

function addPropertyDetailsExpanded(property) {
    const detailsDiv = document.createElement('div');
    detailsDiv.className = 'message ai';
    
    const price = parseFloat(property.price_monthly) || 0;
    const formattedPrice = price > 0 ? `KES ${price.toLocaleString()}/month` : 'Contact for price';
    
    let imageUrl = property.primary_image_url || '';
    if (imageUrl.includes('unsplash.com/photos/')) {
        const photoId = imageUrl.split('/').pop().split('-').pop();
        imageUrl = `https://images.unsplash.com/photo-${photoId}?w=800&h=400&fit=crop`;
    }
    
    if (!imageUrl.startsWith('https://images.unsplash.com')) {
        imageUrl = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&h=400&fit=crop';
    }
    
    const amenities = [];
    if (property.pet_friendly === 'yes') {
        amenities.push('<span class="amenity-tag"><i class="fas fa-paw"></i> Pet Friendly</span>');
    }
    if (property.schools_nearby === 'yes') {
        amenities.push('<span class="amenity-tag"><i class="fas fa-school"></i> Schools Nearby</span>');
    }
    if (property.noise_level === 'quiet') {
        amenities.push('<span class="amenity-tag"><i class="fas fa-volume-mute"></i> Quiet Area</span>');
    }
    if (property.security_features) {
        amenities.push('<span class="amenity-tag"><i class="fas fa-shield-alt"></i> Secure</span>');
    }
    
    const agentPhone = formatWhatsAppNumber(property.agent_contact);
    const agentName = property.agent_name || 'Agent';
    const hasValidPhone = agentPhone !== null;
    
    detailsDiv.innerHTML = `
        <div class="property-details-expanded">
            <div class="detail-header">
                <div class="detail-title">${sanitizeHTML(property.title || 'Apartment')}</div>
                <div class="detail-price">${formattedPrice}</div>
            </div>
            
            <div class="detail-image" style="background-image: url('${imageUrl}');"></div>
            
            <div class="detail-grid">
                <div class="detail-item">
                    <i class="fas fa-bed"></i>
                    <span class="detail-item-text">${property.bedrooms || 0} Bedroom(s)</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-bath"></i>
                    <span class="detail-item-text">${property.bathrooms || 0} Bathroom(s)</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-map-marker-alt"></i>
                    <span class="detail-item-text">${sanitizeHTML(property.neighborhood || 'Nairobi')}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-home"></i>
                    <span class="detail-item-text">${sanitizeHTML(property.property_type || 'Apartment')}</span>
                </div>
            </div>
            
            ${amenities.length > 0 ? `<div class="amenities-list">${amenities.join('')}</div>` : ''}
            
            ${hasValidPhone ? `
                <button class="contact-agent-btn" onclick="contactAgent('${agentPhone}', '${agentName.replace(/'/g, "\\'")}', '${(property.title || '').replace(/'/g, "\\'")}')">
                    <i class="fab fa-whatsapp"></i>
                    Contact ${agentName} on WhatsApp
                </button>
            ` : `
                <div class="contact-unavailable">
                    <i class="fas fa-info-circle"></i>
                    <p><strong>Contact information not available</strong></p>
                    <p>Please use our general inquiry form or call our office.</p>
                </div>
            `}
        </div>
    `;
    
    messagesWrapper.appendChild(detailsDiv);
    scrollToBottom();
}

function contactAgent(agentPhone, agentName, propertyTitle) {
    const validPhone = formatWhatsAppNumber(agentPhone);
    
    if (!validPhone) {
        addAIMessage("Sorry, the agent's contact information is not available or invalid. Please try contacting our office directly.");
        console.error('Invalid phone number:', agentPhone);
        return;
    }
    
    const message = encodeURIComponent(
        `Hi ${agentName}, I'm interested in "${propertyTitle}" listed on NESTEAD Properties. Can you provide more information?`
    );
    
    const whatsappURL = `https://wa.me/${validPhone}?text=${message}`;
    
    console.log('Opening WhatsApp:', whatsappURL);
    window.open(whatsappURL, '_blank');
    
    addAIMessage(`Great! I've opened WhatsApp to contact ${agentName} about "${propertyTitle}". They'll be happy to help!`);
}

// ========================================
// Message Sending (FIXED)
// ========================================

async function sendMessage(message) {
    if (!message.trim() || isProcessing) return;
    
    const userMessage = message.trim();
    messageInput.value = '';
    
    addUserMessage(userMessage);
    
    isProcessing = true;
    sendBtn.disabled = true;
    addTypingIndicator();
    
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT);
        
        console.log('📤 Sending to AI:', { chatInput: userMessage, sessionId });
        
        const response = await fetch(CONFIG.WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chatInput: userMessage,
                sessionId: sessionId
            }),
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const rawData = await response.json();
        
        console.log('========================================');
        console.log('📥 RAW WEBHOOK RESPONSE');
        console.log('========================================');
        console.log(JSON.stringify(rawData, null, 2));
        console.log('========================================');
        
        removeTypingIndicator();
        
        // USE NEW ROBUST PARSER
        const { response: aiResponse, properties } = parseAIResponse(rawData);
        
        console.log('✅ PARSED RESULT:');
        console.log('   - AI Response:', aiResponse);
        console.log('   - Properties:', properties.length);
        
        // Display AI text response (if present and not empty)
        if (aiResponse && aiResponse.trim() !== '') {
            addAIMessage(aiResponse);
        }
        
        // Display properties (if present)
        if (properties && Array.isArray(properties) && properties.length > 0) {
            const validProperties = properties.filter(p => 
                p && typeof p === 'object' && p.property_id
            );
            
            if (validProperties.length > 0) {
                addPropertyCarousel(validProperties);
            } else {
                console.warn('No valid properties in response');
                if (!aiResponse || aiResponse.trim() === '') {
                    addAIMessage('I found some results but had trouble displaying them. Please try rephrasing your request.');
                }
            }
        } else if (!aiResponse || aiResponse.trim() === '') {
            addAIMessage("I'm not sure I understood that. Could you rephrase your question?");
        }
        
    } catch (error) {
        console.error('❌ Error details:', error);
        removeTypingIndicator();
        
        if (error.name === 'AbortError') {
            addAIMessage("Sorry, the request took too long. Please try again with a simpler question.");
        } else if (error.message.includes('HTTP 5')) {
            addAIMessage("The AI service is temporarily unavailable. Please try again in a moment.");
        } else if (error.message.includes('Failed to fetch')) {
            addAIMessage("Connection error. Please check your internet connection and try again.");
        } else {
            addAIMessage("Sorry, something went wrong. Please try rephrasing your question.");
        }
    } finally {
        isProcessing = false;
        sendBtn.disabled = false;
    }
}

// ========================================
// PDF DOWNLOAD
// ========================================

// ========================================
// ENHANCED PDF EXPORT WITH VISUAL PROPERTY CARDS
// Replace the downloadChatAsPDF() function with this
// ========================================

async function downloadChatAsPDF() {
    try {
        // Show loading overlay
        const overlay = document.getElementById('pdfLoadingOverlay');
        overlay.style.display = 'flex';
        
        // Since jsPDF has limitations, we'll generate a better-formatted PDF
        // by creating an HTML version and converting it
        await generateEnhancedPDF();
        
        overlay.style.display = 'none';
        
    } catch (error) {
        console.error('PDF generation error:', error);
        document.getElementById('pdfLoadingOverlay').style.display = 'none';
        
        let errorMsg = "Sorry, there was an error generating the PDF. ";
        if (error.message.includes('jsPDF')) {
            errorMsg += "The PDF library failed to load. Please refresh the page and try again.";
        } else {
            errorMsg += "Please try again or contact support if the problem persists.";
        }
        
        addAIMessage(errorMsg);
        console.error('Full error details:', error);
    }
}

async function generateEnhancedPDF() {
    if (!window.jspdf) {
        throw new Error('jsPDF library not loaded');
    }
    
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p', 'mm', 'a4');
    
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);
    let yPosition = margin;
    
    // Helper function to check if we need a new page
    function checkNewPage(requiredHeight) {
        if (yPosition + requiredHeight > pageHeight - 20) {
            pdf.addPage();
            yPosition = margin;
            return true;
        }
        return false;
    }
    
    // Load and add logo
    let logo = null;
    try {
        logo = await loadImageAsDataURL('nplogo-bg.png');
        if (logo) {
            pdf.addImage(logo, 'PNG', margin, yPosition, 40, 20);
            yPosition += 25;
        }
    } catch (error) {
        console.warn('Could not load logo:', error);
        yPosition += 5;
    }
    
    // Header
    pdf.setFontSize(20);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(26, 31, 58);
    pdf.text('NESTEAD Properties', margin, yPosition);
    yPosition += 8;
    
    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(107, 127, 184);
    pdf.text('Chat Conversation Export', margin, yPosition);
    yPosition += 10;
    
    pdf.setFontSize(10);
    pdf.setTextColor(100, 100, 100);
    const exportDate = new Date().toLocaleString();
    pdf.text(`Exported: ${exportDate}`, margin, yPosition);
    yPosition += 10;
    
    // Separator line
    pdf.setDrawColor(212, 175, 55);
    pdf.setLineWidth(0.5);
    pdf.line(margin, yPosition, pageWidth - margin, yPosition);
    yPosition += 8;
    
    // Get all messages
    const messages = document.querySelectorAll('.message:not(.typing-message)');
    
    if (messages.length === 0) {
        pdf.setFontSize(12);
        pdf.setTextColor(100, 100, 100);
        pdf.text('No messages to export yet.', margin, yPosition);
    }
    
    for (const message of messages) {
        const isUser = message.classList.contains('user');
        const bubble = message.querySelector('.message-bubble');
        
        if (!bubble) continue;
        
        const textElement = bubble.querySelector('.message-text');
        const timeElement = bubble.querySelector('.message-time');
        
        // Handle text messages
        if (textElement) {
            const text = textElement.textContent.trim();
            const time = timeElement ? timeElement.textContent : '';
            
            checkNewPage(20);
            
            // Set message styling
            if (isUser) {
                pdf.setFillColor(74, 95, 157);
                pdf.setTextColor(255, 255, 255);
            } else {
                pdf.setFillColor(245, 245, 245);
                pdf.setTextColor(26, 31, 58);
            }
            
            // Word wrap text
            pdf.setFontSize(10);
            pdf.setFont('helvetica', 'normal');
            const lines = pdf.splitTextToSize(text, contentWidth - 10);
            const bubbleHeight = Math.max((lines.length * 5) + 8, 12);
            
            checkNewPage(bubbleHeight + 5);
            
            // Draw bubble
            const bubbleX = isUser ? pageWidth - margin - contentWidth + 40 : margin;
            const bubbleWidth = contentWidth - 40;
            
            try {
                pdf.roundedRect(bubbleX, yPosition, bubbleWidth, bubbleHeight, 3, 3, 'F');
            } catch (error) {
                pdf.rect(bubbleX, yPosition, bubbleWidth, bubbleHeight, 'F');
            }
            
            // Add text
            pdf.text(lines, bubbleX + 5, yPosition + 6);
            
            // Add time
            if (time) {
                pdf.setFontSize(8);
                pdf.setFont('helvetica', 'italic');
                if (isUser) {
                    pdf.setTextColor(200, 200, 200);
                } else {
                    pdf.setTextColor(150, 150, 150);
                }
                pdf.text(time, bubbleX + 5, yPosition + bubbleHeight - 2);
            }
            
            yPosition += bubbleHeight + 5;
        }
        
        // Handle property carousel with VISUAL CARDS
        const carousel = bubble.querySelector('.properties-carousel');
        if (carousel) {
            const propertyCards = carousel.querySelectorAll('.property-card');
            
            if (propertyCards.length > 0) {
                checkNewPage(15);
                yPosition += 5;
                
                // Section header
                pdf.setFontSize(14);
                pdf.setFont('helvetica', 'bold');
                pdf.setTextColor(26, 31, 58);
                pdf.text(`🏠 ${propertyCards.length} Properties Found`, margin, yPosition);
                yPosition += 10;
                
                // Draw each property card with VISUAL LAYOUT
                for (const card of propertyCards) {
                    const cardHeight = 55; // Increased for visual card
                    checkNewPage(cardHeight + 10);
                    
                    const title = card.querySelector('.property-title')?.textContent || 'Property';
                    const location = card.querySelector('.property-location')?.textContent || '';
                    const price = card.querySelector('.property-price')?.textContent || '';
                    const features = card.querySelector('.property-features')?.textContent || '';
                    const badge = card.querySelector('.property-badge')?.textContent || '';
                    
                    // Card border with shadow effect
                    pdf.setFillColor(255, 255, 255);
                    pdf.setDrawColor(200, 200, 200);
                    pdf.setLineWidth(0.5);
                    
                    // Shadow
                    pdf.setFillColor(230, 230, 230);
                    pdf.rect(margin + 1, yPosition + 1, contentWidth, cardHeight, 'F');
                    
                    // Main card
                    pdf.setFillColor(255, 255, 255);
                    pdf.setDrawColor(212, 175, 55);
                    pdf.setLineWidth(0.8);
                    try {
                        pdf.roundedRect(margin, yPosition, contentWidth, cardHeight, 4, 4, 'FD');
                    } catch (error) {
                        pdf.rect(margin, yPosition, contentWidth, cardHeight, 'FD');
                    }
                    
                    let cardY = yPosition + 8;
                    
                    // Badge (top right corner)
                    if (badge) {
                        pdf.setFontSize(8);
                        pdf.setFont('helvetica', 'bold');
                        
                        // Badge background color based on type
                        if (badge.toLowerCase().includes('budget')) {
                            pdf.setFillColor(46, 204, 113); // Green
                        } else if (badge.toLowerCase().includes('premium')) {
                            pdf.setFillColor(212, 175, 55); // Gold
                        } else if (badge.toLowerCase().includes('value')) {
                            pdf.setFillColor(52, 152, 219); // Blue
                        } else {
                            pdf.setFillColor(149, 165, 166); // Gray
                        }
                        
                        const badgeWidth = 25;
                        const badgeHeight = 6;
                        const badgeX = pageWidth - margin - badgeWidth - 5;
                        
                        try {
                            pdf.roundedRect(badgeX, yPosition + 5, badgeWidth, badgeHeight, 2, 2, 'F');
                        } catch (error) {
                            pdf.rect(badgeX, yPosition + 5, badgeWidth, badgeHeight, 'F');
                        }
                        
                        pdf.setTextColor(255, 255, 255);
                        pdf.text(badge, badgeX + badgeWidth/2, yPosition + 8.5, { align: 'center' });
                    }
                    
                    // Property Title (bold, larger)
                    pdf.setFontSize(13);
                    pdf.setFont('helvetica', 'bold');
                    pdf.setTextColor(26, 31, 58);
                    const titleLines = pdf.splitTextToSize(title, contentWidth - 35);
                    pdf.text(titleLines, margin + 5, cardY);
                    cardY += Math.min(titleLines.length * 6, 12);
                    
                    // Location with icon
                    pdf.setFontSize(10);
                    pdf.setFont('helvetica', 'normal');
                    pdf.setTextColor(107, 127, 184);
                    pdf.text('📍 ' + location.trim(), margin + 5, cardY);
                    cardY += 7;
                    
                    // Features in a box
                    if (features) {
                        pdf.setFillColor(245, 248, 250);
                        try {
                            pdf.roundedRect(margin + 5, cardY - 3, contentWidth - 10, 8, 2, 2, 'F');
                        } catch (error) {
                            pdf.rect(margin + 5, cardY - 3, contentWidth - 10, 8, 'F');
                        }
                        
                        pdf.setFontSize(9);
                        pdf.setTextColor(74, 95, 157);
                        pdf.text(features.trim(), margin + 8, cardY + 2);
                        cardY += 10;
                    }
                    
                    // Price (prominent, bottom)
                    pdf.setFontSize(16);
                    pdf.setFont('helvetica', 'bold');
                    pdf.setTextColor(212, 175, 55);
                    pdf.text(price, margin + 5, yPosition + cardHeight - 8);
                    
                    // Divider line at bottom
                    pdf.setDrawColor(240, 240, 240);
                    pdf.setLineWidth(0.3);
                    pdf.line(margin + 5, yPosition + cardHeight - 3, pageWidth - margin - 5, yPosition + cardHeight - 3);
                    
                    yPosition += cardHeight + 8;
                }
            }
        }
        
        // Handle expanded property details
        const expandedDetails = bubble.querySelector('.property-details-expanded');
        if (expandedDetails) {
            checkNewPage(50);
            yPosition += 5;
            
            const detailTitle = expandedDetails.querySelector('.detail-title')?.textContent || '';
            const detailPrice = expandedDetails.querySelector('.detail-price')?.textContent || '';
            const detailItems = expandedDetails.querySelectorAll('.detail-item-text');
            const amenityTags = expandedDetails.querySelectorAll('.amenity-tag');
            
            const expandedHeight = 45;
            checkNewPage(expandedHeight + 10);
            
            // Expanded details box
            pdf.setFillColor(245, 250, 255);
            pdf.setDrawColor(74, 95, 157);
            pdf.setLineWidth(1);
            
            try {
                pdf.roundedRect(margin, yPosition, contentWidth, expandedHeight, 4, 4, 'FD');
            } catch (error) {
                pdf.rect(margin, yPosition, contentWidth, expandedHeight, 'FD');
            }
            
            let detailY = yPosition + 10;
            
            // Title
            pdf.setFontSize(13);
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(26, 31, 58);
            const detailTitleLines = pdf.splitTextToSize(detailTitle, contentWidth - 10);
            pdf.text(detailTitleLines, margin + 5, detailY);
            detailY += Math.min(detailTitleLines.length * 6, 12);
            
            // Price
            pdf.setFontSize(15);
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(212, 175, 55);
            pdf.text(detailPrice, margin + 5, detailY);
            detailY += 10;
            
            // Details in grid
            pdf.setFontSize(9);
            pdf.setFont('helvetica', 'normal');
            pdf.setTextColor(74, 95, 157);
            
            let itemText = '';
            detailItems.forEach((item, index) => {
                if (index < 4) {
                    itemText += item.textContent.trim() + (index < 3 ? '  •  ' : '');
                }
            });
            if (itemText) {
                pdf.text(itemText, margin + 5, detailY);
                detailY += 6;
            }
            
            // Amenities
            if (amenityTags.length > 0) {
                let amenityText = 'Features: ';
                amenityTags.forEach((tag, index) => {
                    amenityText += tag.textContent.trim() + (index < amenityTags.length - 1 ? ', ' : '');
                });
                const amenityLines = pdf.splitTextToSize(amenityText, contentWidth - 10);
                pdf.text(amenityLines, margin + 5, detailY);
            }
            
            yPosition += expandedHeight + 8;
        }
    }
    
    // Footer on last page
    pdf.setFontSize(8);
    pdf.setTextColor(150, 150, 150);
    pdf.setFont('helvetica', 'italic');
    pdf.text('Generated by NESTEAD Properties AI Assistant', pageWidth / 2, pageHeight - 10, { align: 'center' });
    
    // Save PDF
    const fileName = `NESTEAD_Chat_${new Date().getTime()}.pdf`;
    pdf.save(fileName);
    
    addAIMessage(`✅ Your chat with property cards has been downloaded as "${fileName}"`);
}

function loadImageAsDataURL(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        
        const timeout = setTimeout(() => {
            reject(new Error('Image load timeout'));
        }, 5000);
        
        img.onload = function() {
            clearTimeout(timeout);
            try {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                
                const format = url.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
                const quality = format === 'image/jpeg' ? 0.8 : undefined;
                
                resolve(canvas.toDataURL(format, quality));
            } catch (error) {
                clearTimeout(timeout);
                reject(error);
            }
        };
        
        img.onerror = function() {
            clearTimeout(timeout);
            reject(new Error('Failed to load image: ' + url));
        };
        
        if (url.startsWith('http')) {
            img.crossOrigin = 'Anonymous';
        }
        
        img.src = url;
    });
}

// ========================================
// MOBILE TOUCH IMPROVEMENTS
// ========================================

function improvePropertyCardScroll() {
    const propertyCards = document.querySelectorAll('.property-card');
    propertyCards.forEach(card => {
        card.addEventListener('touchstart', function(e) {
            this.style.opacity = '0.8';
        }, { passive: true });
        
        card.addEventListener('touchend', function(e) {
            this.style.opacity = '1';
        }, { passive: true });
        
        card.addEventListener('touchcancel', function(e) {
            this.style.opacity = '1';
        }, { passive: true });
    });
}

// ========================================
// Event Listeners
// ========================================

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 NESTEAD Properties Chat initializing...');
    console.log('Session ID:', sessionId);
    
    if (initializeSupabase()) {
        await loadAllApartments();
    }
    
    setTimeout(() => {
        addAIMessage("Hello! I'm your NESTEAD Properties AI Assistant. I'm here to help you find your perfect home in Nairobi. What are you looking for?");
    }, 500);
    
    sendBtn.addEventListener('click', () => {
        sendMessage(messageInput.value);
    });
    
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage(messageInput.value);
        }
    });
    
    document.querySelectorAll('.quick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const message = btn.dataset.message;
            if (message && !isProcessing) {
                messageInput.value = message;
                sendMessage(message);
            }
        });
    });
    
    document.querySelectorAll('button').forEach(button => {
        button.addEventListener('touchend', function(e) {
            e.preventDefault();
            this.click();
        }, { passive: false });
    });
    
    console.log('✅ Chat initialized successfully');
});

window.showPropertyDetails = showPropertyDetails;
window.contactAgent = contactAgent;
window.resetConversation = resetConversation;
window.downloadChatAsPDF = downloadChatAsPDF;