import { GoogleGenAI, Type, Schema } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface LabelDefinition {
  name: string;
  description: string;
  tooltip: string;
  color: string;
  priority: number;
  encryption: boolean;
  watermark: boolean;
  autoLabeling: boolean;
  subLabels?: LabelDefinition[];
}

export interface TaxonomyResult {
  labels: LabelDefinition[];
  rationale: string;
}

export async function generateTaxonomy(
  orgName: string,
  industry: string,
  dataTypes: string
): Promise<TaxonomyResult> {
  const prompt = `
    You are a Microsoft Purview Information Protection expert.
    Create a recommended sensitivity labeling taxonomy for an organization with the following profile:
    - Organization Name: ${orgName}
    - Industry: ${industry}
    - Primary Data Types to Protect: ${dataTypes}

    Generate a hierarchical list of labels (e.g., Personal, Public, General, Confidential, Highly Confidential) 
    with appropriate sub-labels tailored to their industry and data types.
    Include settings for encryption, watermarking, and auto-labeling where appropriate.
    Also provide a brief rationale for this taxonomy.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          rationale: {
            type: Type.STRING,
            description: "Explanation of why this taxonomy fits the organization.",
          },
          labels: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                tooltip: { type: Type.STRING },
                color: { type: Type.STRING, description: "Hex color code or Purview color name" },
                priority: { type: Type.INTEGER },
                encryption: { type: Type.BOOLEAN },
                watermark: { type: Type.BOOLEAN },
                autoLabeling: { type: Type.BOOLEAN },
                subLabels: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      description: { type: Type.STRING },
                      tooltip: { type: Type.STRING },
                      color: { type: Type.STRING },
                      priority: { type: Type.INTEGER },
                      encryption: { type: Type.BOOLEAN },
                      watermark: { type: Type.BOOLEAN },
                      autoLabeling: { type: Type.BOOLEAN },
                    },
                    required: ["name", "description", "tooltip", "color", "priority", "encryption", "watermark", "autoLabeling"],
                  },
                },
              },
              required: ["name", "description", "tooltip", "color", "priority", "encryption", "watermark", "autoLabeling"],
            },
          },
        },
        required: ["rationale", "labels"],
      },
    },
  });

  if (!response.text) {
    throw new Error("Failed to generate taxonomy: No response from AI.");
  }

  let text = response.text.trim();
  if (text.startsWith('```json')) {
    text = text.substring(7);
  } else if (text.startsWith('```')) {
    text = text.substring(3);
  }
  if (text.endsWith('```')) {
    text = text.substring(0, text.length - 3);
  }
  text = text.trim();

  try {
    return JSON.parse(text) as TaxonomyResult;
  } catch (e) {
    console.error("Failed to parse JSON:", text);
    throw new Error("The AI returned an invalid taxonomy format. Please try again.");
  }
}

export interface DlpPolicy {
  id: string;
  name: string;
  locations: {
    exchange: boolean;
    sharepoint: boolean;
    onedrive: boolean;
    endpoint: boolean;
  };
  conditions: {
    labels: string[];
    sensitiveInfoTypes: string[];
  };
  action: 'Block' | 'Audit' | 'Warn';
  exceptions: {
    domains: string;
    usersGroups: string;
    justification?: string;
    owner?: string;
    approvalNotes?: string;
    riskAcknowledged?: boolean;
    showAdvanced?: boolean;
  };
}

export async function generateImplementationPlan(
  orgName: string,
  licensing: string,
  hasTestGroup: boolean,
  testGroupName: string,
  labels: LabelDefinition[],
  dlpPolicies: DlpPolicy[]
): Promise<string> {
  const prompt = `
    You are a Microsoft Purview Information Protection expert.
    Create a detailed, step-by-step implementation plan (in Markdown) for an engineer to configure the following sensitivity labels and DLP policies in the Microsoft Purview compliance portal.

    Organization: ${orgName}
    Licensing: ${licensing}
    Test Group Created: ${hasTestGroup ? 'Yes (' + testGroupName + ')' : 'No'}

    Labels to configure:
    ${JSON.stringify(labels, null, 2)}

    DLP Policies to configure:
    ${JSON.stringify(dlpPolicies, null, 2)}

    The plan should include:
    1. Prerequisites check (mentioning their licensing and test group status).
    2. Architecture & Data Flow Section:
       - Provide a simple, text-based visual flow: [User Action] -> [Label Applied] -> [DLP Evaluation] -> [Enforcement Outcome].
       - Explain service interactions based on the selected locations in the DLP policies (Exchange, SharePoint/OneDrive, Endpoint). Describe where labeling happens, where DLP evaluates, and what enforcement looks like. Keep it simple (high-school level) using bullet flows.
       - Include an "Enforcement Scenarios" section with 2-3 real-world examples based on the provided labels and DLP policies.
    3. Step-by-step click-path instructions for the Purview portal (e.g., "Go to Information Protection -> Labels -> Create a label").
    4. Specific configurations for each label and sub-label based on the provided JSON (encryption, watermarking, etc.).
    5. DLP Policies section: Clearly show the enforcement logic in plain English (e.g., "If X label -> enforce Y action"). Provide step-by-step instructions to create these DLP policies in the Data Loss Prevention section.
    6. Instructions on publishing the labels and DLP policies to the test group.
    7. Next steps after testing.

    Make it highly actionable and easy to follow for an engineer. Do NOT use external diagramming tools, keep it text-based.
  `;

  console.log("Prompt length:", prompt.length);
  // console.log("Prompt:", prompt);

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
  });

  return response.text || "Failed to generate implementation plan.";
}

export function generateGraphJson(labels: LabelDefinition[], dlpPolicies: DlpPolicy[]): string {
  // This is a simplified representation of what a Graph API payload might look like
  // for creating sensitivity labels. In reality, the Graph API for Purview labels
  // is complex and often requires specific GUIDs and tenant-specific configurations.
  // This serves as the "advanced export" requested.
  
  const graphPayload = {
    "@odata.context": "https://graph.microsoft.com/beta/$metadata#security/informationProtection",
    "sensitivityLabels": labels.map(label => ({
      "name": label.name,
      "description": label.description,
      "color": label.color,
      "sensitivity": label.priority,
      "tooltip": label.tooltip,
      "isActive": true,
      "applicationMode": "manual",
      "assignedPolicies": [],
      "encryption": label.encryption ? { "state": "enabled" } : { "state": "disabled" },
      "watermark": label.watermark ? { "state": "enabled", "text": "CONFIDENTIAL" } : { "state": "disabled" },
      "subLabels": label.subLabels?.map(sub => ({
        "name": sub.name,
        "description": sub.description,
        "color": sub.color,
        "sensitivity": sub.priority,
        "tooltip": sub.tooltip,
        "isActive": true,
        "encryption": sub.encryption ? { "state": "enabled" } : { "state": "disabled" },
        "watermark": sub.watermark ? { "state": "enabled", "text": "CONFIDENTIAL" } : { "state": "disabled" },
      })) || []
    })),
    "dlpPolicies": dlpPolicies.map(policy => ({
      "name": policy.name,
      "state": "enabled",
      "locations": Object.entries(policy.locations).filter(([_, enabled]) => enabled).map(([loc]) => loc),
      "rules": [
        {
          "name": `${policy.name} Rule`,
          "conditions": {
            "sensitivityLabels": policy.conditions.labels,
            "sensitiveInformationTypes": policy.conditions.sensitiveInfoTypes
          },
          "actions": [
            {
              "type": policy.action.toLowerCase()
            }
          ],
          "exceptions": {
            "allowedDomains": policy.exceptions.domains.split(',').map(s => s.trim()).filter(Boolean),
            "allowedUsersOrGroups": policy.exceptions.usersGroups.split(',').map(s => s.trim()).filter(Boolean),
            "justification": policy.exceptions.justification || "",
            "owner": policy.exceptions.owner || "",
            "approvalNotes": policy.exceptions.approvalNotes || "",
            "riskLevel": (() => {
              const hasExceptions = policy.exceptions.domains.trim() !== '' || policy.exceptions.usersGroups.trim() !== '';
              if (!hasExceptions) return "";
              const labels = policy.conditions.labels.map(l => l.toLowerCase());
              const isHighlyConfidential = labels.some(l => l.includes('highly confidential') || l.includes('strict'));
              const isConfidential = labels.some(l => l.includes('confidential') || l.includes('restricted'));
              if (isHighlyConfidential) return "High";
              if (isConfidential && policy.exceptions.domains.trim() !== '') return "Medium";
              return "Low";
            })()
          }
        }
      ]
    }))
  };

  return JSON.stringify(graphPayload, null, 2);
}
