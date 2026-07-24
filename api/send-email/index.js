/**
 * Netlify / Vercel serverless function - Brevo email proxy
 * Netlify: place at netlify/functions/send-email.js or api/send-email/index.js
 * Vercel: api/send-email/index.js (this file)
 *
 * Environment variables: BREVO_API_KEY, FROM_EMAIL, FROM_NAME, TO_EMAIL
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildContactEmail(data) {
  let body = 'Hello,<br><br>A new contact request received.<br><br>';
  body += '<u><b>Information about your visitor:</b></u><br><br>';
  if (data.fst_name) body += '<br>Name: ' + escapeHtml(data.fst_name);
  if (data.lst_name) body += '<br>Last Name: ' + escapeHtml(data.lst_name);
  if (data.email_Id) body += '<br>Email: ' + escapeHtml(data.email_Id);
  if (data.mob_no) body += '<br>Mobile: ' + escapeHtml(data.mob_no);
  if (data.cmp_name) body += '<br>Company Name: ' + escapeHtml(data.cmp_name);
  if (data.query_about) body += '<br>I am inquiring about: ' + escapeHtml(data.query_about);
  if (data.adrs) body += '<br>Address: ' + escapeHtml(data.adrs);
  if (data.city) body += '<br>City: ' + escapeHtml(data.city);
  if (data.state) body += '<br>State: ' + escapeHtml(data.state);
  if (data.pin_code) body += '<br>Pincode: ' + escapeHtml(data.pin_code);
  if (data.country) body += '<br>Country: ' + escapeHtml(data.country);
  if (data.masg) body += '<br>Comments: ' + escapeHtml(data.masg);
  if (data.htmlText) body += '<br>Subscribe to our Newsletters: ' + escapeHtml(data.htmlText);
  if (data.check2) body += '<br>Multi-Media Surveys: ' + escapeHtml(data.check2);
  if (data.check3) body += '<br>Omnibus: ' + escapeHtml(data.check3);
  if (data.check4) body += '<br>Target Group Index: ' + escapeHtml(data.check4);
  if (data.check5) body += '<br>Ad-Spend Analysis: ' + escapeHtml(data.check5);
  if (data.check6) body += '<br>TV Audience Ratings: ' + escapeHtml(data.check6);
  if (data.check7) body += '<br>General Updates: ' + escapeHtml(data.check7);
  body += '<br><br>Regards<br><br><br><br>';
  return { subject: 'ArabResearch.com - New Contact Request', htmlContent: body };
}

function buildSubscribeEmail(data) {
  const format = escapeHtml(data.htmlText || 'unknown');
  const email = escapeHtml(data.email || '');
  let body = 'Hello,<br><br>A new user would like to receive regular updates from PARC in ' + format + ' format.<br><br>';
  body += '<u><b>Information about your visitor:</b></u><br><br>';
  body += 'Email Id: ' + email;
  body += '<br><br>Regards<br><br><br><br>';
  return { subject: 'ArabResearch.com - New Subscription', htmlContent: body };
}

function buildKnowledgeBaseEmail(data) {
  const fname = escapeHtml(data.fname || '');
  const lname = escapeHtml(data.lname || '');
  let body = 'Hello,<br><br>Visitor: ' + fname + ' ' + lname + ' is downloading data from Knowledge Base Session.<br><br>';
  body += '<u><b>Information about your visitor:</b></u><br><br>';
  body += '<br>Name: ' + fname + ' ' + lname;
  body += '<br>Email Id: ' + escapeHtml(data.email || '');
  body += '<br>Company Name: ' + escapeHtml(data.cnyname || '');
  body += '<br>Country Name: ' + escapeHtml(data.cname || '');
  body += '<br>Mobile Number: ' + escapeHtml(data.mobno || '');
  body += '<br><br>Regards<br><br><br><br>';
  return { subject: 'ArabResearch.com - Downloading from Website', htmlContent: body };
}

async function sendBrevoEmail(subject, htmlContent) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) throw new Error('BREVO_API_KEY not configured');

  const fromEmail = process.env.FROM_EMAIL || 'admin@arabresearch.com';
  const fromName = process.env.FROM_NAME || 'Website Administrator';
  const toEmail = process.env.TO_EMAIL || 'marketing@parc.ae';

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: toEmail }],
      subject,
      htmlContent,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error('Brevo API error: ' + response.status + ' ' + err);
  }

  return response.json();
}

module.exports = async function handler(req, res) {
  Object.entries(CORS_HEADERS).forEach(([key, value]) => res.setHeader(key, value));

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { type, data } = req.body;

    if (!type || !data) {
      return res.status(400).json({ error: 'Missing type or data' });
    }

    let emailContent;
    switch (type) {
      case 'contact':
        if (!data.email_Id || !data.fst_name) {
          return res.status(400).json({ error: 'Email and name are mandatory' });
        }
        emailContent = buildContactEmail(data);
        break;
      case 'subscribe':
        if (!data.email || !data.htmlText) {
          return res.status(400).json({ error: 'Selection and email are mandatory' });
        }
        emailContent = buildSubscribeEmail(data);
        break;
      case 'knowledge-base':
        if (!data.email) {
          return res.status(400).json({ error: 'Email is mandatory' });
        }
        emailContent = buildKnowledgeBaseEmail(data);
        break;
      default:
        return res.status(400).json({ error: 'Invalid type' });
    }

    await sendBrevoEmail(emailContent.subject, emailContent.htmlContent);
    return res.status(200).json({ success: true, message: 'Email sent successfully' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
};
