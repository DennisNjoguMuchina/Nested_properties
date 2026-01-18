// ========================================
// NESTEAD PROPERTIES - WhatsApp Style Chat
// PRODUCTION VERSION with Safety Guards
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
    REQUEST_TIMEOUT: 90000  // 90 seconds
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
// Property Display Functions
// ========================================

function addPropertyCarousel(properties) {
    if (!properties || properties.length === 0) {
        console.warn('No properties to display');
        return;
    }

    const carouselDiv = document.createElement('div');
    carouselDiv.className = 'message ai';
    
    const propertyCards = properties.map(prop => createPropertyCard(prop)).join('');
    
    carouselDiv.innerHTML = `
        <div class="message-bubble" style="max-width: 90%; padding: 1rem;">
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
    
    // UPDATE 3: IMAGE URL SAFETY (PREVENT BROKEN CARDS)
    let imageUrl = property.primary_image_url || '';
    if (imageUrl.includes('unsplash.com/photos/')) {
        const photoId = imageUrl.split('/').pop().split('-').pop();
        imageUrl = `https://images.unsplash.com/photo-${photoId}?w=500&h=300&fit=crop`;
    }
    
    // Guarantee valid Unsplash URL or fallback
    if (!imageUrl.startsWith('https://images.unsplash.com')) {
        imageUrl = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=500&h=300&fit=crop';
    }
    
    let agentPhone = (property.agent_contact || '').toString().replace(/\D/g, '');
    const agentName = property.agent_name || 'Agent';
    
    // Check if phone is valid (not the placeholder)
    const hasValidPhone = agentPhone && agentPhone !== '255000000000';
    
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
                        <button class="whatsapp-btn" style="opacity: 0.5; cursor: not-allowed;" disabled>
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
    
    // Mark card as selected
    selectedPropertyId = propertyId;
    document.querySelectorAll('.property-card').forEach(card => {
        card.classList.remove('selected');
    });
    const selectedCard = document.querySelector(`[data-property-id="${propertyId}"]`);
    if (selectedCard) selectedCard.classList.add('selected');
    
    // Add user message
    addUserMessage(`Tell me more about ${property.title}`);
    
    // Add typing indicator
    addTypingIndicator();
    
    setTimeout(() => {
        removeTypingIndicator();
        
        // Add expanded details
        addPropertyDetailsExpanded(property);
        
        // Add AI response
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
    
    // Fix image URL with safety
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
    
    let agentPhone = (property.agent_contact || '').toString().replace(/\D/g, '');
    const agentName = property.agent_name || 'Agent';
    const hasValidPhone = agentPhone && agentPhone !== '255000000000';
    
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
                <p style="text-align: center; color: var(--text-light); padding: 1rem;">
                    Contact information not available. Please use our contact form.
                </p>
            `}
        </div>
    `;
    
    messagesWrapper.appendChild(detailsDiv);
    scrollToBottom();
}

function contactAgent(agentPhone, agentName, propertyTitle) {
    if (!agentPhone || agentPhone === '255000000000') {
        addAIMessage("Sorry, agent contact information is not available for this property. Please try another property or use our contact form.");
        return;
    }
    
    const message = encodeURIComponent(`Hi ${agentName}, I'm interested in "${propertyTitle}" listed on NESTEAD Properties. Can you provide more information?`);
    window.open(`https://wa.me/${agentPhone}?text=${message}`, '_blank');
    
    addAIMessage(`Great! I've opened WhatsApp for you to contact ${agentName} about this property. They'll be happy to answer any questions you have!`);
}

// ========================================
// Message Sending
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
        // Send to n8n AI
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT);
        
        console.log('Sending to AI:', { chatInput: userMessage, sessionId });
        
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
        
        const data = await response.json();
        console.log('AI Response:', data);
        
        removeTypingIndicator();
        
        let aiResponse = '';
        let properties = [];
        
        // UPDATE 2: FRONTEND RESPONSE HANDLING (SAFE GUARD)
        if (Array.isArray(data) && data.length > 0 && data[0].json) {
            // n8n array format: [{ json: { response, properties } }]
            aiResponse = data[0].json.response || '';
            properties = Array.isArray(data[0].json.properties) ? data[0].json.properties : [];
        } else if (data && typeof data === 'object' && 'response' in data) {
            // Direct object format: { response, properties }
            aiResponse = data.response || '';
            properties = Array.isArray(data.properties) ? data.properties : [];
        } else {
            // Fallback - unexpected format
            console.warn('Unexpected response format:', data);
            aiResponse = typeof data === 'string' ? data : JSON.stringify(data);
        }
        
        console.log('Parsed:', { aiResponse, propertiesCount: properties.length });
        
        // Display AI response
        if (aiResponse) {
            addAIMessage(aiResponse);
        }
        
        // UPDATE 4: DO NOT CLEAR GRID ON NORMAL CHAT
        // Only update grid when properties exist and are not empty
        if (properties && Array.isArray(properties) && properties.length > 0) {
            addPropertyCarousel(properties);
        }
        // Grid stays unchanged if no properties (normal conversation)
        
    } catch (error) {
        console.error('Error details:', error);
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
// Event Listeners
// ========================================

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 NESTEAD Properties Chat initializing...');
    console.log('Session ID:', sessionId);
    
    // Initialize Supabase and load properties
    if (initializeSupabase()) {
        await loadAllApartments();
    }
    
    // Welcome message
    setTimeout(() => {
        addAIMessage("Hello! I'm your NESTEAD Properties AI Assistant. I'm here to help you find your perfect home in Nairobi. What are you looking for?");
    }, 500);
    
    // Send button
    sendBtn.addEventListener('click', () => {
        sendMessage(messageInput.value);
    });
    
    // Enter key
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage(messageInput.value);
        }
    });
    
    // Quick action buttons
    document.querySelectorAll('.quick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const message = btn.dataset.message;
            if (message && !isProcessing) {
                messageInput.value = message;
                sendMessage(message);
            }
        });
    });
    
    console.log('✅ Chat initialized successfully');
});

// Expose functions globally
window.showPropertyDetails = showPropertyDetails;
window.contactAgent = contactAgent;
window.resetConversation = resetConversation;