import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, CheckCircle, Loader2, Download, FileJson, FileText, X, Info, User, Tag, Shield, Ban, AlertTriangle, CheckCircle2, ArrowRight, Plus } from 'lucide-react';
import { generateTaxonomy, generateImplementationPlan, generateGraphJson, LabelDefinition, TaxonomyResult, DlpPolicy } from '../services/ai';
import Markdown from 'react-markdown';

type Step = 'welcome' | 'org-profile' | 'prerequisites' | 'generating' | 'review' | 'dlp-enforcement' | 'architecture' | 'export';

interface OrgProfile {
  name: string;
  industry: string;
  dataTypes: string;
}

interface Prerequisites {
  licensing: string;
  hasTestGroup: boolean;
  testGroupName: string;
}

const INDUSTRY_DATA_TYPES: Record<string, string> = {
  "Accounting & Tax Services": "Client Financial Records, Tax Returns, PII, Corporate Financials",
  "Aerospace & Defense": "Classified Military Data, Export-Controlled Data (ITAR), Engineering Designs, Intellectual Property",
  "Agriculture": "Crop Yield Data, Supply Chain Contracts, Financial Records, Employee PII",
  "Architecture & Engineering": "CAD Drawings, Project Specifications, Client Contracts, Intellectual Property",
  "Automotive": "Vehicle Telemetry, Customer Financial Data, Supply Chain Contracts, Engineering Designs",
  "Banking & Finance": "Financial Records, Credit Card Data (PCI), Bank Account Details, PII, Transaction Histories",
  "Biotechnology": "Genomic Data, Clinical Trial Results, Intellectual Property, PHI",
  "Chemicals": "Chemical Formulas, Trade Secrets, Safety Data Sheets, Environmental Compliance Records",
  "Construction": "Architectural Blueprints, Bidding Documents, Employee PII, Financial Records",
  "Consulting & Professional Services": "Client Confidential Information, Strategic Plans, Financial Audits, Employee PII",
  "Education": "Student Records (FERPA), PII, Research Data, Financial Aid Information",
  "Energy & Utilities": "Critical Infrastructure Data, Customer PII, Smart Meter Data, Operational Technology (OT) Data",
  "Food & Beverage": "Recipes/Formulas, Supply Chain Data, Quality Control Records, Employee PII",
  "Government & Public Sector": "Classified Information, Citizen PII, Tax Records, Defense Data",
  "Healthcare": "Protected Health Information (PHI), Personally Identifiable Information (PII), Medical Records, Insurance Claims",
  "Hospitality & Tourism": "Guest PII, Payment Card Information (PCI), Booking Histories, Loyalty Program Data",
  "Human Resources & Staffing": "Employee PII, Salary Data, Performance Reviews, Background Checks",
  "Information Technology (IT)": "Source Code, API Keys, Network Configurations, System Logs, Intellectual Property",
  "Insurance": "Policyholder PII, Health Data (PHI), Claims Data, Financial Records",
  "Legal": "Client-Attorney Privileged Information, Case Files, Contracts, PII, Intellectual Property",
  "Manufacturing": "Intellectual Property, Trade Secrets, Supply Chain Data, Employee PII",
  "Marketing & Advertising": "Campaign Strategies, Customer Demographics, Client Confidential Data, Analytics Data",
  "Media & Entertainment": "Unreleased Content, Copyrighted Material, Subscriber PII, Royalty Financials",
  "Mining & Metals": "Geological Surveys, Operational Technology (OT) Data, Supply Chain Contracts, Employee PII",
  "Non-Profit & Charities": "Donor PII, Financial Records, Beneficiary Data, Grant Information",
  "Pharmaceuticals": "Clinical Trial Data, Intellectual Property, PHI, Research & Development (R&D) Data",
  "Real Estate": "Property Deeds, Tenant PII, Financial Transactions, Lease Agreements",
  "Retail & E-commerce": "Customer PII, Payment Card Information (PCI), Purchase History, Supply Chain Data",
  "Telecommunications": "Call Detail Records (CDR), Customer PII, Network Infrastructure Data, Billing Information",
  "Transportation & Logistics": "Shipping Manifests, Customer PII, Fleet Tracking Data, Supply Chain Contracts"
};

const SENSITIVE_INFO_CATEGORIES = {
  "PII": [
    "U.S. Social Security Number (SSN)",
    "Driver's License Number",
    "Passport Number",
    "Tax ID",
    "Email Address",
    "Phone Number",
    "Employee ID"
  ],
  "Financial": [
    "Credit Card Number",
    "Bank Account Number"
  ],
  "Health": [
    "Protected Health Information (PHI)",
    "Medical Record Number"
  ],
  "Other": [
    "Custom Confidential Data"
  ]
};

const QUICK_TEMPLATES = {
  "PII Protection": ["U.S. Social Security Number (SSN)", "Driver's License Number", "Passport Number"],
  "Financial Data": ["Credit Card Number", "Bank Account Number", "Tax ID"],
  "HR Data": ["U.S. Social Security Number (SSN)", "Employee ID", "Bank Account Number"]
};

const getRecommendationMessage = (labels: string[]) => {
  if (!labels || labels.length === 0) {
    return <span>Select a label to see recommended protection guidance.</span>;
  }

  const SENSITIVITY_PRIORITY = [
    { key: 'highly confidential', text: ' data includes sensitive PII and financial data.' },
    { key: 'strict', text: ' data includes sensitive PII and financial data.' },
    { key: 'restricted', text: ' data typically includes internal and contact-related information.' },
    { key: 'confidential', text: ' data typically includes internal and contact-related information.' },
    { key: 'general', text: ' data typically includes standard internal business information.' },
    { key: 'public', text: ' data typically does not require DLP protection.' },
    { key: 'personal', text: ' data typically does not require DLP protection.' }
  ];

  let highestPriorityMatch = null;
  let highestPriorityIndex = 999;
  let matchedOriginalLabel = '';

  labels.forEach(label => {
    const lowerLabel = label.toLowerCase();
    const index = SENSITIVITY_PRIORITY.findIndex(s => lowerLabel.includes(s.key));
    if (index !== -1 && index < highestPriorityIndex) {
      highestPriorityIndex = index;
      highestPriorityMatch = SENSITIVITY_PRIORITY[index];
      matchedOriginalLabel = label;
    }
  });

  if (highestPriorityMatch) {
    return (
      <span>
        <strong>{matchedOriginalLabel}</strong>{highestPriorityMatch.text}
      </span>
    );
  }

  return <span>Select a label to see recommended protection guidance.</span>;
};

const DATA_TYPE_CATEGORIES = {
  "PII": ["U.S. Social Security Number (SSN)", "Driver's License Number", "Passport Number", "Email Address", "Phone Number", "Employee PII", "Customer PII", "Patient PII"],
  "Financial": ["Credit Card Data (PCI)", "Bank Account Details", "Financial Records", "Tax Returns", "Corporate Financials", "Salary Data"],
  "Legal": ["Client-Attorney Privileged Information", "Case Files", "Contracts", "Lease Agreements", "Property Deeds"],
  "Operational": ["Source Code", "API Keys", "Network Configurations", "System Logs", "Intellectual Property", "Trade Secrets", "Supply Chain Data", "Engineering Designs"],
  "Health": ["Protected Health Information (PHI)", "Medical Records", "Clinical Trial Data", "Genomic Data"]
};

const getIndustryReasoning = (industry: string) => {
  if (!industry) return null;
  const lowerInd = industry.toLowerCase();
  if (lowerInd.includes('health') || lowerInd.includes('bio') || lowerInd.includes('pharma')) {
    return `Based on ${industry}, we prioritize research, clinical, and health-related data.`;
  }
  if (lowerInd.includes('finance') || lowerInd.includes('bank') || lowerInd.includes('account')) {
    return `Based on ${industry}, we prioritize financial records and sensitive payment data.`;
  }
  if (lowerInd.includes('tech') || lowerInd.includes('software') || lowerInd.includes('it')) {
    return `Based on ${industry}, we prioritize intellectual property, source code, and operational data.`;
  }
  if (lowerInd.includes('gov') || lowerInd.includes('defense')) {
    return `Based on ${industry}, we prioritize classified information and citizen data.`;
  }
  return `Based on ${industry}, we prioritize the most common sensitive data types for your sector.`;
};

export default function Wizard() {
  const [currentStep, setCurrentStep] = useState<Step>('welcome');
  const [orgProfile, setOrgProfile] = useState<OrgProfile>({ name: '', industry: '', dataTypes: '' });
  const [selectedDataTypes, setSelectedDataTypes] = useState<string[]>([]);
  const [customDataType, setCustomDataType] = useState('');
  const [prerequisites, setPrerequisites] = useState<Prerequisites>({ licensing: 'Microsoft 365 E5', hasTestGroup: false, testGroupName: '' });
  
  const [taxonomy, setTaxonomy] = useState<TaxonomyResult | null>(null);
  const [dlpPolicies, setDlpPolicies] = useState<DlpPolicy[]>([]);
  const [implementationPlan, setImplementationPlan] = useState<string | null>(null);
  const [graphJson, setGraphJson] = useState<string | null>(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTechnicalFlow, setShowTechnicalFlow] = useState(false);

  const handleNext = async () => {
    setError(null);
    if (currentStep === 'welcome') setCurrentStep('org-profile');
    else if (currentStep === 'org-profile') setCurrentStep('prerequisites');
    else if (currentStep === 'prerequisites') {
      setCurrentStep('generating');
      try {
        const dataTypesString = selectedDataTypes.join(', ');
        const result = await generateTaxonomy(orgProfile.name, orgProfile.industry, dataTypesString);
        setTaxonomy(result);
        setCurrentStep('review');
      } catch (err) {
        console.error("Error generating taxonomy:", err);
        setError(err instanceof Error ? err.message : "Failed to generate taxonomy. Please try again.");
        setCurrentStep('prerequisites');
      }
    }
    else if (currentStep === 'review') {
      if (dlpPolicies.length === 0 && taxonomy) {
        const starterPolicies: DlpPolicy[] = taxonomy.labels.map((label, idx) => {
          let action: 'Block' | 'Warn' | 'Audit' = 'Audit';
          const lowerName = label.name.toLowerCase();
          if (lowerName.includes('highly') || lowerName.includes('strict')) action = 'Block';
          else if (lowerName.includes('confidential') || lowerName.includes('restricted')) action = 'Warn';
          else if (lowerName.includes('general') || lowerName.includes('public')) action = 'Audit';

          return {
            id: Date.now().toString() + idx,
            name: `${label.name} Enforcement`,
            locations: { exchange: true, sharepoint: true, onedrive: true, endpoint: true },
            conditions: { labels: [label.name], sensitiveInfoTypes: [] },
            action,
            exceptions: { domains: '', usersGroups: '', justification: '', owner: '', approvalNotes: '', riskAcknowledged: false, showAdvanced: false }
          };
        });
        setDlpPolicies(starterPolicies);
      }
      setCurrentStep('dlp-enforcement');
    }
    else if (currentStep === 'dlp-enforcement') {
      // Validate exceptions
      for (const policy of dlpPolicies) {
        const hasExceptions = policy.exceptions.domains.trim() !== '' || policy.exceptions.usersGroups.trim() !== '';
        if (hasExceptions) {
          if (!policy.exceptions.justification?.trim()) {
            setError(`Policy "${policy.name}" requires a Business Justification for its exceptions.`);
            return;
          }
          if (!policy.exceptions.owner?.trim()) {
            setError(`Policy "${policy.name}" requires an Exception Owner for its exceptions.`);
            return;
          }
          const labels = policy.conditions.labels.map(l => l.toLowerCase());
          const isHighlyConfidential = labels.some(l => l.includes('highly confidential') || l.includes('strict'));
          if (isHighlyConfidential && policy.action === 'Block' && !policy.exceptions.riskAcknowledged) {
            setError(`Policy "${policy.name}" requires risk acknowledgment for Highly Confidential exceptions.`);
            return;
          }
          
          // Domain validation
          if (policy.exceptions.domains.trim()) {
            const domains = policy.exceptions.domains.split(',').map(d => d.trim()).filter(d => d);
            const personalDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'aol.com'];
            for (const domain of domains) {
              if (domain.includes('*') || personalDomains.includes(domain.toLowerCase()) || !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)) {
                 setError(`Policy "${policy.name}" contains an invalid or high-risk domain: ${domain}`);
                 return;
              }
            }
          }
        }
      }
      setCurrentStep('architecture');
    }
    else if (currentStep === 'architecture') {
      setCurrentStep('export');
      setIsGeneratingPlan(true);
      try {
        if (taxonomy) {
          const plan = await generateImplementationPlan(
            orgProfile.name,
            prerequisites.licensing,
            prerequisites.hasTestGroup,
            prerequisites.testGroupName,
            taxonomy.labels,
            dlpPolicies
          );
          setImplementationPlan(plan);
          setGraphJson(generateGraphJson(taxonomy.labels, dlpPolicies));
        } else {
          console.warn("Cannot generate plan: taxonomy is null");
          setImplementationPlan("Error: Taxonomy data is missing. Please start over.");
        }
      } catch (error) {
        console.error("Error generating plan:", error);
        if (error instanceof Error) {
            console.error("Error message:", error.message);
        }
        setImplementationPlan(`Error generating plan: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`);
      } finally {
        setIsGeneratingPlan(false);
      }
    }
  };

  const handleBack = () => {
    if (currentStep === 'org-profile') setCurrentStep('welcome');
    else if (currentStep === 'prerequisites') setCurrentStep('org-profile');
    else if (currentStep === 'review') setCurrentStep('prerequisites');
    else if (currentStep === 'dlp-enforcement') setCurrentStep('review');
    else if (currentStep === 'architecture') setCurrentStep('dlp-enforcement');
    else if (currentStep === 'export') setCurrentStep('architecture');
  };

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const SENSITIVITY_ORDER = ['Personal', 'Public', 'General', 'Confidential', 'Highly Confidential', 'Strict', 'Restricted'];

  const getSensitivityScore = (label: string) => {
    const lowerLabel = label.toLowerCase();
    const index = SENSITIVITY_ORDER.findIndex(s => lowerLabel.includes(s.toLowerCase()));
    return index !== -1 ? index : 99;
  };

  const scenariosMap = new Map<string, { labelName: string, policy: DlpPolicy }>();
  dlpPolicies.forEach(policy => {
    if (policy.conditions.labels.length > 0) {
      policy.conditions.labels.forEach(label => {
        scenariosMap.set(label, { labelName: label, policy });
      });
    } else if (policy.conditions.sensitiveInfoTypes.length > 0) {
      const label = policy.conditions.sensitiveInfoTypes[0] + (policy.conditions.sensitiveInfoTypes.length > 1 ? ' & others' : '');
      scenariosMap.set(label, { labelName: label, policy });
    }
  });

  const scenarios = Array.from(scenariosMap.values()).sort((a, b) => {
    return getSensitivityScore(a.labelName) - getSensitivityScore(b.labelName);
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col min-h-[600px]">
        
        {/* Header */}
        <div className="bg-blue-600 px-8 py-6 text-white flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Purview Taxonomy Wizard</h1>
            <p className="text-blue-100 mt-1 text-sm">Microsoft Purview Information Protection</p>
          </div>
          <div className="flex space-x-2">
            {['welcome', 'org-profile', 'prerequisites', 'review', 'dlp-enforcement', 'architecture', 'export'].map((step, index) => (
              <div 
                key={step} 
                className={`w-3 h-3 rounded-full ${
                  ['welcome', 'org-profile', 'prerequisites', 'generating', 'review', 'dlp-enforcement', 'architecture', 'export'].indexOf(currentStep) >= index 
                    ? 'bg-white' 
                    : 'bg-blue-400'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 p-8 relative overflow-y-auto">
          <AnimatePresence mode="wait">
            
            {currentStep === 'welcome' && (
              <motion.div
                key="welcome"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex flex-col items-center justify-center h-full text-center space-y-6"
              >
                <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle size={40} />
                </div>
                <h2 className="text-3xl font-bold text-gray-900">Simplify Your Data Protection</h2>
                <p className="text-lg text-gray-600 max-w-2xl">
                  This wizard will guide you through creating a tailored sensitivity labeling taxonomy for your organization using Microsoft Purview. 
                  We'll generate recommended labels, an implementation plan, and automation scripts.
                </p>
              </motion.div>
            )}

            {currentStep === 'org-profile' && (
              <motion.div
                key="org-profile"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold text-gray-900 border-b pb-4">Organization Profile</h2>
                <p className="text-gray-600">Tell us about your organization so we can recommend the right labels.</p>
                
                <div className="space-y-4 max-w-xl">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Organization Name</label>
                    <input 
                      type="text" 
                      value={orgProfile.name}
                      onChange={(e) => setOrgProfile({...orgProfile, name: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-shadow"
                      placeholder="e.g., Contoso Motors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Industry</label>
                    <select 
                      value={orgProfile.industry}
                      onChange={(e) => {
                        const newIndustry = e.target.value;
                        const recommended = INDUSTRY_DATA_TYPES[newIndustry] 
                          ? INDUSTRY_DATA_TYPES[newIndustry].split(',').map(s => s.trim()) 
                          : [];
                        setOrgProfile({
                          ...orgProfile, 
                          industry: newIndustry,
                          dataTypes: INDUSTRY_DATA_TYPES[newIndustry] || orgProfile.dataTypes
                        });
                        setSelectedDataTypes(recommended);
                      }}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-shadow bg-white"
                    >
                      <option value="" disabled>Select your industry...</option>
                      {Object.keys(INDUSTRY_DATA_TYPES).map(ind => (
                        <option key={ind} value={ind}>{ind}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Primary Data Types to Protect</label>
                    <div className="border border-gray-300 rounded-lg p-4 bg-white space-y-4">
                      
                      {/* Recommended Section */}
                      {orgProfile.industry && (
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Recommended for {orgProfile.industry}</span>
                          </div>
                          <div className="flex flex-wrap gap-2 mb-2">
                            {selectedDataTypes.map(dt => (
                              <span key={dt} className="inline-flex items-center bg-blue-100 text-blue-800 text-sm px-3 py-1 rounded-full">
                                {dt}
                                <button
                                  onClick={() => setSelectedDataTypes(selectedDataTypes.filter(t => t !== dt))}
                                  className="ml-1.5 text-blue-600 hover:text-blue-800 focus:outline-none"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                          <p className="text-xs text-gray-500 italic">{getIndustryReasoning(orgProfile.industry)}</p>
                        </div>
                      )}

                      {/* Add More Section */}
                      <div className="pt-2 border-t border-gray-100">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Additional Data Types</span>
                        
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="flex-1 relative">
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value && !selectedDataTypes.includes(e.target.value)) {
                                  setSelectedDataTypes([...selectedDataTypes, e.target.value]);
                                }
                              }}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 appearance-none bg-white"
                            >
                              <option value="" disabled>+ Add from categories...</option>
                              {Object.entries(DATA_TYPE_CATEGORIES).map(([category, types]) => (
                                <optgroup key={category} label={category}>
                                  {types.map(type => (
                                    <option key={type} value={type} disabled={selectedDataTypes.includes(type)}>
                                      {type}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                              <Plus className="w-4 h-4" />
                            </div>
                          </div>
                          
                          <div className="flex-1 flex gap-2">
                            <input
                              type="text"
                              value={customDataType}
                              onChange={(e) => setCustomDataType(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && customDataType.trim() && !selectedDataTypes.includes(customDataType.trim())) {
                                  e.preventDefault();
                                  setSelectedDataTypes([...selectedDataTypes, customDataType.trim()]);
                                  setCustomDataType('');
                                }
                              }}
                              placeholder="Type custom data type..."
                              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                            />
                            <button
                              onClick={() => {
                                if (customDataType.trim() && !selectedDataTypes.includes(customDataType.trim())) {
                                  setSelectedDataTypes([...selectedDataTypes, customDataType.trim()]);
                                  setCustomDataType('');
                                }
                              }}
                              disabled={!customDataType.trim()}
                              className="px-3 py-2 bg-gray-100 text-gray-700 rounded-md border border-gray-300 hover:bg-gray-200 disabled:opacity-50 text-sm font-medium whitespace-nowrap"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                        
                        <div className="mt-3 flex justify-end">
                          <button
                            onClick={() => {
                              // Suggest more logic: pick 2 random items not currently selected
                              const allTypes = Object.values(DATA_TYPE_CATEGORIES).flat();
                              const availableTypes = allTypes.filter(t => !selectedDataTypes.includes(t));
                              if (availableTypes.length > 0) {
                                const shuffled = availableTypes.sort(() => 0.5 - Math.random());
                                const toAdd = shuffled.slice(0, Math.min(2, shuffled.length));
                                setSelectedDataTypes([...selectedDataTypes, ...toAdd]);
                              }
                            }}
                            className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center"
                          >
                            <Plus className="w-3 h-3 mr-1" /> Suggest More
                          </button>
                        </div>
                      </div>
                      
                      {selectedDataTypes.length === 0 && (
                        <p className="text-xs text-red-500 mt-2">Warning: Please select at least one data type to protect.</p>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {currentStep === 'prerequisites' && (
              <motion.div
                key="prerequisites"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold text-gray-900 border-b pb-4">Prerequisites & Environment</h2>
                <p className="text-gray-600">Let's check your environment setup before we design the taxonomy.</p>
                
                {error && (
                  <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4">
                    <p className="text-sm text-red-700 font-medium">{error}</p>
                  </div>
                )}

                <div className="space-y-6 max-w-xl">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Microsoft 365 Licensing</label>
                    <select 
                      value={prerequisites.licensing}
                      onChange={(e) => setPrerequisites({...prerequisites, licensing: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                    >
                      <option value="Microsoft 365 E5">Microsoft 365 E5 (Full Features, Auto-labeling)</option>
                      <option value="Microsoft 365 E3">Microsoft 365 E3 (Manual Labeling)</option>
                      <option value="Business Premium">Business Premium</option>
                      <option value="Other">Other / Unsure</option>
                    </select>
                    <p className="text-xs text-gray-500 mt-1">E5 is required for automatic labeling policies.</p>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <label className="flex items-center space-x-3 mb-4">
                      <input 
                        type="checkbox" 
                        checked={prerequisites.hasTestGroup}
                        onChange={(e) => setPrerequisites({...prerequisites, hasTestGroup: e.target.checked})}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <span className="text-sm font-medium text-gray-900">I have created a pilot/test group in Entra ID</span>
                    </label>
                    
                    {prerequisites.hasTestGroup && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="ml-8"
                      >
                        <label className="block text-sm font-medium text-gray-700 mb-1">Test Group Name</label>
                        <input 
                          type="text" 
                          value={prerequisites.testGroupName}
                          onChange={(e) => setPrerequisites({...prerequisites, testGroupName: e.target.value})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          placeholder="e.g., SG-Purview-Pilot-Users"
                        />
                      </motion.div>
                    )}
                    {!prerequisites.hasTestGroup && (
                      <p className="text-sm text-amber-600 ml-8">
                        Recommendation: Create a security group in Entra ID (e.g., "Purview Pilot") before publishing labels organization-wide.
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {currentStep === 'generating' && (
              <motion.div
                key="generating"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center h-full space-y-6 py-12"
              >
                <Loader2 className="w-16 h-16 text-blue-600 animate-spin" />
                <h2 className="text-2xl font-bold text-gray-900">Analyzing Organization Profile</h2>
                <p className="text-gray-600 text-center max-w-md">
                  Our AI is analyzing your industry and data types to generate a best-practice sensitivity labeling taxonomy tailored for {orgProfile.name || 'your organization'}...
                </p>
              </motion.div>
            )}

            {currentStep === 'review' && taxonomy && (
              <motion.div
                key="review"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-end border-b pb-4">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">Recommended Taxonomy</h2>
                    <p className="text-gray-600 mt-1">Review the AI-generated labels for your organization.</p>
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-blue-800">
                  <strong>Rationale:</strong> {taxonomy.rationale}
                </div>

                <div className="space-y-4 mt-6">
                  {taxonomy.labels.map((label, idx) => (
                    <div key={idx} className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
                      <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex justify-between items-center">
                        <div className="flex items-center space-x-3">
                          <div className="w-4 h-4 rounded-full" style={{ backgroundColor: label.color || '#ccc' }} />
                          <h3 className="font-bold text-gray-900">{label.name}</h3>
                        </div>
                        <div className="flex space-x-2 text-xs">
                          {label.encryption && <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded-md font-medium">Encryption</span>}
                          {label.watermark && <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-md font-medium">Watermark</span>}
                          {label.autoLabeling && <span className="bg-green-100 text-green-800 px-2 py-1 rounded-md font-medium">Auto-label</span>}
                        </div>
                      </div>
                      <div className="p-4">
                        <p className="text-sm text-gray-700 mb-2"><strong>Description:</strong> {label.description}</p>
                        <p className="text-sm text-gray-500 italic"><strong>Tooltip:</strong> "{label.tooltip}"</p>
                        
                        {label.subLabels && label.subLabels.length > 0 && (
                          <div className="mt-4 pl-4 border-l-2 border-gray-200 space-y-3">
                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Sub-labels</h4>
                            {label.subLabels.map((sub, sIdx) => (
                              <div key={sIdx} className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                                <div className="flex justify-between items-center mb-1">
                                  <span className="font-semibold text-gray-800">{sub.name}</span>
                                  <div className="flex space-x-2 text-[10px]">
                                    {sub.encryption && <span className="bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded">Enc</span>}
                                    {sub.watermark && <span className="bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">WM</span>}
                                  </div>
                                </div>
                                <p className="text-xs text-gray-600">{sub.description}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {currentStep === 'dlp-enforcement' && (
              <motion.div
                key="dlp-enforcement"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-end border-b pb-4">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">DLP Enforcement Mapping</h2>
                    <p className="text-gray-600 mt-1">Define Data Loss Prevention policies to enforce actions based on sensitivity labels.</p>
                  </div>
                  <button 
                    onClick={() => setDlpPolicies([...dlpPolicies, {
                      id: Date.now().toString(),
                      name: 'New DLP Policy',
                      locations: { exchange: true, sharepoint: true, onedrive: true, endpoint: true },
                      conditions: { labels: [], sensitiveInfoTypes: [] },
                      action: 'Audit',
                      exceptions: { domains: '', usersGroups: '', justification: '', owner: '', approvalNotes: '', riskAcknowledged: false, showAdvanced: false }
                    }])}
                    className="px-4 py-2 bg-blue-100 text-blue-700 rounded-lg font-medium hover:bg-blue-200 transition-colors text-sm"
                  >
                    + Add Policy
                  </button>
                </div>

                <div className="space-y-6 mt-6">
                  {dlpPolicies.map((policy, idx) => {
                    const recMessage = getRecommendationMessage(policy.conditions.labels);
                    const isPublic = policy.conditions.labels.some(l => l.toLowerCase().includes('public') || l.toLowerCase().includes('general'));

                    return (
                    <div key={policy.id} className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
                      <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex justify-between items-center">
                        <input 
                          type="text" 
                          value={policy.name}
                          onChange={(e) => {
                            const newPolicies = [...dlpPolicies];
                            newPolicies[idx].name = e.target.value;
                            setDlpPolicies(newPolicies);
                          }}
                          className="font-bold text-gray-900 bg-transparent border-none focus:ring-0 p-0 w-1/2"
                          placeholder="Policy Name"
                        />
                        <button 
                          onClick={() => setDlpPolicies(dlpPolicies.filter(p => p.id !== policy.id))}
                          className="text-red-500 hover:text-red-700 text-sm font-medium"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                        
                        {/* Left Column */}
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Locations</label>
                            <div className="flex flex-wrap gap-3">
                              {Object.entries(policy.locations).map(([loc, isEnabled]) => (
                                <label key={loc} className="flex items-center space-x-2 text-sm">
                                  <input 
                                    type="checkbox" 
                                    checked={isEnabled}
                                    onChange={(e) => {
                                      const newPolicies = [...dlpPolicies];
                                      newPolicies[idx].locations = { ...newPolicies[idx].locations, [loc]: e.target.checked };
                                      setDlpPolicies(newPolicies);
                                    }}
                                    className="rounded text-blue-600 focus:ring-blue-500"
                                  />
                                  <span className="capitalize">{loc}</span>
                                </label>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Conditions</label>
                            <div className="space-y-4">
                              <div>
                                <span className="text-xs text-gray-500 block mb-1">Sensitivity Labels</span>
                                <div className="flex flex-wrap gap-2">
                                  {taxonomy?.labels.map(label => (
                                    <label key={label.name} className="inline-flex items-center bg-gray-100 px-2 py-1 rounded text-xs">
                                      <input 
                                        type="checkbox" 
                                        checked={policy.conditions.labels.includes(label.name)}
                                        onChange={(e) => {
                                          const newPolicies = [...dlpPolicies];
                                          const currentPolicy = newPolicies[idx];
                                          if (e.target.checked) {
                                            currentPolicy.conditions.labels.push(label.name);
                                            
                                            // Auto-fill logic
                                            const lowerName = label.name.toLowerCase();
                                            if (lowerName.includes('highly') || lowerName.includes('strict')) {
                                              const toAdd = ['U.S. Social Security Number (SSN)', 'Credit Card Number', 'Bank Account Number'];
                                              currentPolicy.conditions.sensitiveInfoTypes = Array.from(new Set([...currentPolicy.conditions.sensitiveInfoTypes, ...toAdd]));
                                            } else if (lowerName.includes('confidential') || lowerName.includes('restricted')) {
                                              const toAdd = ['Email Address', 'Phone Number', 'Employee ID'];
                                              currentPolicy.conditions.sensitiveInfoTypes = Array.from(new Set([...currentPolicy.conditions.sensitiveInfoTypes, ...toAdd]));
                                            } else if (lowerName.includes('public') || lowerName.includes('general')) {
                                              currentPolicy.conditions.sensitiveInfoTypes = [];
                                            }
                                          } else {
                                            currentPolicy.conditions.labels = currentPolicy.conditions.labels.filter(l => l !== label.name);
                                          }
                                          setDlpPolicies(newPolicies);
                                        }}
                                        className="mr-1.5 rounded text-blue-600 focus:ring-blue-500 w-3 h-3"
                                      />
                                      {label.name}
                                    </label>
                                  ))}
                                </div>
                              </div>
                              
                              <div>
                                <div className="flex items-center mb-1">
                                  <span className="text-xs text-gray-500 block">Sensitive Info Types</span>
                                  <div className="group relative ml-2">
                                    <Info className="w-3.5 h-3.5 text-gray-400 cursor-help" />
                                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 hidden group-hover:block w-48 p-2 bg-gray-800 text-white text-xs rounded shadow-lg z-10">
                                      These are types of sensitive data the system will detect when applying DLP policies.
                                    </div>
                                  </div>
                                </div>

                                {recMessage && (
                                  <div className="mb-2 p-2 bg-blue-50 border-l-2 border-blue-500 text-xs text-blue-700">
                                    {recMessage}
                                  </div>
                                )}

                                {!isPublic && (
                                  <div className="flex flex-wrap gap-2 mb-2">
                                    {Object.entries(QUICK_TEMPLATES).map(([name, types]) => (
                                      <button
                                        key={name}
                                        onClick={() => {
                                          const newPolicies = [...dlpPolicies];
                                          newPolicies[idx].conditions.sensitiveInfoTypes = Array.from(new Set([...newPolicies[idx].conditions.sensitiveInfoTypes, ...types]));
                                          setDlpPolicies(newPolicies);
                                        }}
                                        className="text-[10px] bg-gray-100 hover:bg-gray-200 text-gray-700 px-2 py-1 rounded border border-gray-300 transition-colors"
                                      >
                                        + {name}
                                      </button>
                                    ))}
                                  </div>
                                )}

                                <div className="border border-gray-300 rounded-md p-2 bg-white">
                                  <div className="flex flex-wrap gap-1 mb-2">
                                    {policy.conditions.sensitiveInfoTypes.map(sit => (
                                      <span key={sit} className="inline-flex items-center bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                                        {sit}
                                        <button
                                          onClick={() => {
                                            const newPolicies = [...dlpPolicies];
                                            newPolicies[idx].conditions.sensitiveInfoTypes = newPolicies[idx].conditions.sensitiveInfoTypes.filter(t => t !== sit);
                                            setDlpPolicies(newPolicies);
                                          }}
                                          className="ml-1 text-blue-600 hover:text-blue-800"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                  <select
                                    disabled={isPublic}
                                    value=""
                                    onChange={(e) => {
                                      if (e.target.value) {
                                        const newPolicies = [...dlpPolicies];
                                        if (!newPolicies[idx].conditions.sensitiveInfoTypes.includes(e.target.value)) {
                                          newPolicies[idx].conditions.sensitiveInfoTypes.push(e.target.value);
                                        }
                                        setDlpPolicies(newPolicies);
                                      }
                                    }}
                                    className="w-full text-sm border-none focus:ring-0 p-0 text-gray-600 bg-transparent disabled:opacity-50"
                                  >
                                    <option value="" disabled>Add sensitive info type...</option>
                                    {Object.entries(SENSITIVE_INFO_CATEGORIES).map(([category, types]) => (
                                      <optgroup key={category} label={category}>
                                        {types.map(type => (
                                          <option key={type} value={type} disabled={policy.conditions.sensitiveInfoTypes.includes(type)}>
                                            {type}
                                          </option>
                                        ))}
                                      </optgroup>
                                    ))}
                                  </select>
                                </div>
                                
                                {policy.conditions.labels.length === 0 && policy.conditions.sensitiveInfoTypes.length === 0 && (
                                  <p className="text-xs text-red-500 mt-1">Warning: Please select at least one label or sensitive info type.</p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Right Column */}
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Action</label>
                            <select 
                              value={policy.action}
                              onChange={(e) => {
                                const newPolicies = [...dlpPolicies];
                                newPolicies[idx].action = e.target.value as any;
                                setDlpPolicies(newPolicies);
                              }}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                            >
                              <option value="Block">Block (Restrict access/sharing)</option>
                              <option value="Warn">Warn (Show policy tip with override)</option>
                              <option value="Audit">Audit (Allow but log activity)</option>
                            </select>
                          </div>

                          <div className="border border-gray-200 rounded-lg overflow-hidden">
                            <button
                              onClick={() => {
                                const newPolicies = [...dlpPolicies];
                                newPolicies[idx].exceptions.showAdvanced = !newPolicies[idx].exceptions.showAdvanced;
                                setDlpPolicies(newPolicies);
                              }}
                              className="w-full px-4 py-3 bg-gray-50 text-left text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center justify-between hover:bg-gray-100 transition-colors"
                            >
                              Advanced Exception Controls
                              <ChevronRight className={`w-4 h-4 transform transition-transform ${policy.exceptions.showAdvanced ? 'rotate-90' : ''}`} />
                            </button>

                            {policy.exceptions.showAdvanced && (
                              <div className="space-y-4 bg-white p-4 border-t border-gray-200">
                                
                                {/* Smart Suggestions */}
                                <div className="flex flex-wrap gap-2 mb-2">
                                  <button
                                    onClick={() => {
                                      const newPolicies = [...dlpPolicies];
                                      newPolicies[idx].exceptions.domains = 'partner.com';
                                      newPolicies[idx].exceptions.justification = 'Approved third-party partner for data exchange';
                                      newPolicies[idx].exceptions.owner = 'Vendor Management';
                                      setDlpPolicies(newPolicies);
                                    }}
                                    className="px-2 py-1 bg-white border border-gray-300 rounded text-xs text-gray-700 hover:bg-gray-50"
                                  >
                                    Trusted Vendor Domain
                                  </button>
                                  <button
                                    onClick={() => {
                                      const newPolicies = [...dlpPolicies];
                                      newPolicies[idx].exceptions.usersGroups = 'Executive Leadership Team';
                                      newPolicies[idx].exceptions.justification = 'Executive communication and external sharing requirements';
                                      newPolicies[idx].exceptions.owner = 'Chief of Staff';
                                      setDlpPolicies(newPolicies);
                                    }}
                                    className="px-2 py-1 bg-white border border-gray-300 rounded text-xs text-gray-700 hover:bg-gray-50"
                                  >
                                    Executive Leadership Exception
                                  </button>
                                  <button
                                    onClick={() => {
                                      const newPolicies = [...dlpPolicies];
                                      newPolicies[idx].exceptions.domains = 'external-counsel.com';
                                      newPolicies[idx].exceptions.justification = 'External legal counsel review and collaboration';
                                      newPolicies[idx].exceptions.owner = 'Legal Department';
                                      setDlpPolicies(newPolicies);
                                    }}
                                    className="px-2 py-1 bg-white border border-gray-300 rounded text-xs text-gray-700 hover:bg-gray-50"
                                  >
                                    Legal / Compliance Review
                                  </button>
                                </div>

                                {/* Risk Level Indicator */}
                                {(() => {
                                  const hasExceptions = policy.exceptions.domains.trim() !== '' || policy.exceptions.usersGroups.trim() !== '';
                                  if (!hasExceptions) return null;
                                  
                                  const labels = policy.conditions.labels.map(l => l.toLowerCase());
                                  const isHighlyConfidential = labels.some(l => l.includes('highly confidential') || l.includes('strict'));
                                  const isConfidential = labels.some(l => l.includes('confidential') || l.includes('restricted'));
                                  
                                  let riskLevel = 'Low';
                                  let riskColor = 'bg-green-100 text-green-800';
                                  if (isHighlyConfidential) {
                                    riskLevel = 'High';
                                    riskColor = 'bg-red-100 text-red-800';
                                  } else if (isConfidential && policy.exceptions.domains.trim() !== '') {
                                    riskLevel = 'Medium';
                                    riskColor = 'bg-yellow-100 text-yellow-800';
                                  }

                                  return (
                                    <div className="flex items-center space-x-2">
                                      <span className="text-xs font-medium text-gray-600">Risk Level:</span>
                                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${riskColor}`}>
                                        {riskLevel}
                                      </span>
                                    </div>
                                  );
                                })()}

                                {/* Context-Aware Warning */}
                                {(() => {
                                  const labels = policy.conditions.labels.map(l => l.toLowerCase());
                                  const isHighlyConfidential = labels.some(l => l.includes('highly confidential') || l.includes('strict'));
                                  if (isHighlyConfidential && policy.action === 'Block') {
                                    return (
                                      <div className="bg-red-50 border-l-4 border-red-500 p-3 rounded">
                                        <div className="flex items-start">
                                          <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 mr-2" />
                                          <div>
                                            <p className="text-xs text-red-800 font-medium">Exceptions for Highly Confidential data introduce risk and should be tightly controlled.</p>
                                            <label className="flex items-center mt-2 cursor-pointer">
                                              <input
                                                type="checkbox"
                                                checked={policy.exceptions.riskAcknowledged || false}
                                                onChange={(e) => {
                                                  const newPolicies = [...dlpPolicies];
                                                  newPolicies[idx].exceptions.riskAcknowledged = e.target.checked;
                                                  setDlpPolicies(newPolicies);
                                                }}
                                                className="w-3.5 h-3.5 text-red-600 border-gray-300 rounded focus:ring-red-500"
                                              />
                                              <span className="ml-2 text-xs text-red-700">I acknowledge the risk of allowing exceptions for highly sensitive data</span>
                                            </label>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  }
                                  return null;
                                })()}

                                <div className="space-y-3">
                                  <div>
                                    <span className="text-xs text-gray-700 font-medium block mb-1">Allowed Domains (comma separated)</span>
                                    <input 
                                      type="text" 
                                      value={policy.exceptions.domains}
                                      onChange={(e) => {
                                        const newPolicies = [...dlpPolicies];
                                        newPolicies[idx].exceptions.domains = e.target.value;
                                        setDlpPolicies(newPolicies);
                                      }}
                                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                                      placeholder="e.g., partner.com, vendor.org"
                                    />
                                    {(() => {
                                      if (!policy.exceptions.domains.trim()) return null;
                                      const domains = policy.exceptions.domains.split(',').map(d => d.trim()).filter(d => d);
                                      const personalDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'aol.com'];
                                      for (const domain of domains) {
                                        if (domain.includes('*') || personalDomains.includes(domain.toLowerCase()) || !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)) {
                                          return <p className="text-xs text-red-500 mt-1">Invalid or high-risk domain detected</p>;
                                        }
                                      }
                                      return null;
                                    })()}
                                  </div>
                                  <div>
                                    <span className="text-xs text-gray-700 font-medium block mb-1">Allowed Users/Groups (comma separated)</span>
                                    <input 
                                      type="text" 
                                      value={policy.exceptions.usersGroups}
                                      onChange={(e) => {
                                        const newPolicies = [...dlpPolicies];
                                        newPolicies[idx].exceptions.usersGroups = e.target.value;
                                        setDlpPolicies(newPolicies);
                                      }}
                                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                                      placeholder="e.g., Legal Department, compliance@org.com"
                                    />
                                  </div>
                                </div>

                                {(policy.exceptions.domains.trim() !== '' || policy.exceptions.usersGroups.trim() !== '') && (
                                  <div className="pt-3 border-t border-gray-200 space-y-3">
                                    <div>
                                      <span className="text-xs text-gray-700 font-medium block mb-1">Business Justification <span className="text-red-500">*</span></span>
                                      <input 
                                        type="text" 
                                        value={policy.exceptions.justification || ''}
                                        onChange={(e) => {
                                          const newPolicies = [...dlpPolicies];
                                          newPolicies[idx].exceptions.justification = e.target.value;
                                          setDlpPolicies(newPolicies);
                                        }}
                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                                        placeholder="Reason for exception..."
                                      />
                                    </div>
                                    <div>
                                      <span className="text-xs text-gray-700 font-medium block mb-1">Exception Owner <span className="text-red-500">*</span></span>
                                      <input 
                                        type="text" 
                                        value={policy.exceptions.owner || ''}
                                        onChange={(e) => {
                                          const newPolicies = [...dlpPolicies];
                                          newPolicies[idx].exceptions.owner = e.target.value;
                                          setDlpPolicies(newPolicies);
                                        }}
                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                                        placeholder="e.g., Jane Doe, Compliance Team"
                                      />
                                    </div>
                                    <div>
                                      <span className="text-xs text-gray-700 font-medium block mb-1">Approval Notes (Optional)</span>
                                      <input 
                                        type="text" 
                                        value={policy.exceptions.approvalNotes || ''}
                                        onChange={(e) => {
                                          const newPolicies = [...dlpPolicies];
                                          newPolicies[idx].exceptions.approvalNotes = e.target.value;
                                          setDlpPolicies(newPolicies);
                                        }}
                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                                        placeholder="Ticket #, approval date, etc."
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                  })}
                  
                  {dlpPolicies.length === 0 && (
                    <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                      <p className="text-gray-500">No DLP policies defined. Click "Add Policy" to create one.</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {currentStep === 'architecture' && (
              <motion.div
                key="architecture"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="border-b pb-4 flex justify-between items-end">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">Architecture & Data Flow</h2>
                    <p className="text-gray-600 mt-1">How labels and DLP interact across Microsoft 365 services.</p>
                  </div>
                  <label className="flex items-center cursor-pointer">
                    <div className="relative">
                      <input type="checkbox" className="sr-only" checked={showTechnicalFlow} onChange={() => setShowTechnicalFlow(!showTechnicalFlow)} />
                      <div className={`block w-10 h-6 rounded-full transition-colors ${showTechnicalFlow ? 'bg-blue-500' : 'bg-gray-300'}`}></div>
                      <div className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${showTechnicalFlow ? 'transform translate-x-4' : ''}`}></div>
                    </div>
                    <div className="ml-3 text-sm font-medium text-gray-700">
                      {showTechnicalFlow ? 'Technical Flow' : 'Simple Explanation'}
                    </div>
                  </label>
                </div>

                {/* Dynamic Scenario-Based Flow */}
                <div className="space-y-6">
                  {scenarios.length === 0 ? (
                    <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                      <p className="text-gray-500">No enforcement scenarios defined yet.</p>
                    </div>
                  ) : (
                    scenarios.map(({ labelName, policy }, idx) => {
                      const colors = policy.action === 'Block' 
                        ? { bg: 'bg-red-100', text: 'text-red-600', textDark: 'text-red-700' }
                        : policy.action === 'Warn'
                        ? { bg: 'bg-yellow-100', text: 'text-yellow-600', textDark: 'text-yellow-700' }
                        : { bg: 'bg-green-100', text: 'text-green-600', textDark: 'text-green-700' };
                      
                      const ActionIcon = policy.action === 'Block' ? Ban : policy.action === 'Warn' ? AlertTriangle : CheckCircle2;
                      const userAction = policy.locations.exchange ? 'Sends Email' : policy.locations.endpoint ? 'Copies File' : 'Shares File';

                      return (
                        <div key={idx} className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                          <h4 className="font-bold text-gray-900 mb-6">{labelName} Scenario</h4>
                          
                          <div className="flex flex-col md:flex-row items-center justify-between space-y-4 md:space-y-0 md:space-x-2">
                            {/* Step 1: User Action */}
                            <div className="flex flex-col items-center text-center w-32">
                              <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mb-3">
                                <User className="w-6 h-6" />
                              </div>
                              <span className="text-sm font-medium text-gray-700">{userAction}</span>
                              {showTechnicalFlow && <span className="text-xs text-gray-400 mt-1">User Activity</span>}
                            </div>

                            <ArrowRight className="w-5 h-5 text-gray-300 hidden md:block" />
                            <div className="w-px h-6 bg-gray-300 md:hidden"></div>

                            {/* Step 2: Label Applied */}
                            <div className="flex flex-col items-center text-center w-32">
                              <div className="w-12 h-12 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mb-3">
                                <Tag className="w-6 h-6" />
                              </div>
                              <span className="text-sm font-medium text-gray-700">{labelName}</span>
                              {showTechnicalFlow && <span className="text-xs text-gray-400 mt-1">Metadata Tag</span>}
                            </div>

                            <ArrowRight className="w-5 h-5 text-gray-300 hidden md:block" />
                            <div className="w-px h-6 bg-gray-300 md:hidden"></div>

                            {/* Step 3: DLP Evaluation */}
                            <div className="flex flex-col items-center text-center w-32">
                              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center mb-3">
                                <Shield className="w-6 h-6" />
                              </div>
                              <span className="text-sm font-medium text-gray-700">DLP Check</span>
                              {showTechnicalFlow && <span className="text-xs text-gray-400 mt-1">Policy Match</span>}
                            </div>

                            <ArrowRight className="w-5 h-5 text-gray-300 hidden md:block" />
                            <div className="w-px h-6 bg-gray-300 md:hidden"></div>

                            {/* Step 4: Enforcement Outcome */}
                            <div className="flex flex-col items-center text-center w-32">
                              <div className={`w-12 h-12 rounded-full ${colors.bg} ${colors.text} flex items-center justify-center mb-3`}>
                                <ActionIcon className="w-6 h-6" />
                              </div>
                              <span className={`text-sm font-bold ${colors.textDark}`}>{policy.action}</span>
                              {showTechnicalFlow && <span className="text-xs text-gray-400 mt-1">Enforcement</span>}
                            </div>
                          </div>

                          <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-100 text-sm text-gray-600">
                            {showTechnicalFlow ? (
                              <div className="font-mono text-xs">
                                <span className="text-purple-600">IF</span> Location <span className="text-blue-600">IN</span> [{Object.entries(policy.locations).filter(([_, v]) => v).map(([k]) => k).join(', ')}] <br/>
                                <span className="text-purple-600">AND</span> Label <span className="text-blue-600">IN</span> [{policy.conditions.labels.join(', ')}] <br/>
                                <span className="text-purple-600">THEN</span> Action = <span className="font-bold">{policy.action}</span>
                              </div>
                            ) : (
                              <p>This policy ensures that when a user interacts with <strong>{labelName}</strong> data, the system will automatically <strong>{policy.action.toLowerCase()}</strong> the action to protect sensitive information.</p>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Service Interactions */}
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-gray-900">Service Interactions</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {dlpPolicies.some(p => p.locations.exchange) && (
                      <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm">
                        <h4 className="font-bold text-blue-700 mb-2 flex items-center">
                          <span className="w-2 h-2 bg-blue-600 rounded-full mr-2"></span>
                          Exchange Online
                        </h4>
                        <ul className="text-sm text-gray-600 space-y-2">
                          <li><strong>Labeling:</strong> Happens in Outlook when composing an email.</li>
                          <li><strong>Evaluation:</strong> Exchange DLP scans content on send.</li>
                          <li><strong>Enforcement:</strong> Blocks sending, warns user, or audits silently.</li>
                        </ul>
                      </div>
                    )}
                    {dlpPolicies.some(p => p.locations.sharepoint || p.locations.onedrive) && (
                      <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm">
                        <h4 className="font-bold text-teal-700 mb-2 flex items-center">
                          <span className="w-2 h-2 bg-teal-600 rounded-full mr-2"></span>
                          SharePoint / OneDrive
                        </h4>
                        <ul className="text-sm text-gray-600 space-y-2">
                          <li><strong>Labeling:</strong> Happens in Word/Excel/PowerPoint or web UI.</li>
                          <li><strong>Evaluation:</strong> Scans on file upload or when sharing links.</li>
                          <li><strong>Enforcement:</strong> Revokes guest access, blocks sharing, or warns.</li>
                        </ul>
                      </div>
                    )}
                    {dlpPolicies.some(p => p.locations.endpoint) && (
                      <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm">
                        <h4 className="font-bold text-purple-700 mb-2 flex items-center">
                          <span className="w-2 h-2 bg-purple-600 rounded-full mr-2"></span>
                          Endpoint DLP
                        </h4>
                        <ul className="text-sm text-gray-600 space-y-2">
                          <li><strong>Labeling:</strong> Inherited from the file on the Windows/Mac device.</li>
                          <li><strong>Evaluation:</strong> Scans on user actions (copy, print, USB transfer).</li>
                          <li><strong>Enforcement:</strong> Blocks copy to USB, restricts clipboard, or warns.</li>
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

              </motion.div>
            )}

            {currentStep === 'export' && (
              <motion.div
                key="export"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6 h-full flex flex-col"
              >
                <h2 className="text-2xl font-bold text-gray-900 border-b pb-4">Implementation Plan & Export</h2>
                
                {isGeneratingPlan ? (
                  <div className="flex flex-col items-center justify-center flex-1 space-y-4">
                    <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                    <p className="text-gray-600">Generating detailed implementation plan...</p>
                  </div>
                ) : (
                  <div className="flex flex-col md:flex-row gap-6 h-full">
                    {/* Left Column: Actions */}
                    <div className="w-full md:w-1/3 space-y-4">
                      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-2 flex items-center">
                          <FileText className="w-5 h-5 mr-2 text-blue-600" />
                          Implementation Guide
                        </h3>
                        <p className="text-sm text-gray-600 mb-4">
                          A step-by-step markdown guide for engineers to manually configure these labels in the Purview portal.
                        </p>
                        <button 
                          onClick={() => implementationPlan && downloadFile(implementationPlan, 'Purview-Implementation-Plan.md', 'text/markdown')}
                          disabled={!implementationPlan}
                          className="w-full flex items-center justify-center px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Download Markdown
                        </button>
                      </div>

                      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-2 flex items-center">
                          <FileJson className="w-5 h-5 mr-2 text-green-600" />
                          Automation Payload
                        </h3>
                        <p className="text-sm text-gray-600 mb-4">
                          A JSON payload representing the taxonomy, ready to be used with Microsoft Graph API or automation scripts.
                        </p>
                        <button 
                          onClick={() => graphJson && downloadFile(graphJson, 'Purview-Taxonomy.json', 'application/json')}
                          disabled={!graphJson}
                          className="w-full flex items-center justify-center px-4 py-2 bg-green-50 text-green-700 hover:bg-green-100 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Download JSON
                        </button>
                      </div>
                    </div>

                    {/* Right Column: Preview */}
                    <div className="w-full md:w-2/3 border border-gray-200 rounded-xl overflow-hidden flex flex-col bg-white shadow-sm">
                      <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 font-medium text-sm text-gray-700">
                        Plan Preview
                      </div>
                      <div className="p-6 overflow-y-auto flex-1 prose prose-sm prose-blue max-w-none">
                        <div className="markdown-body">
                          {console.log("Rendering Plan Preview. implementationPlan:", implementationPlan)}
                          {implementationPlan ? (
                            <Markdown>{implementationPlan}</Markdown>
                          ) : (
                            <p className="text-gray-500 italic">No plan generated yet. Complete previous steps.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

          </AnimatePresence>
        </div>

        {/* Footer / Navigation */}
        <div className="bg-gray-50 px-8 py-4 border-t border-gray-200 flex justify-between items-center">
          {currentStep !== 'welcome' && currentStep !== 'generating' ? (
            <button 
              onClick={handleBack}
              className="px-4 py-2 text-gray-600 hover:text-gray-900 font-medium flex items-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5 mr-1" />
              Back
            </button>
          ) : <div></div>}

          {currentStep !== 'export' && currentStep !== 'generating' && (
            <button 
              onClick={handleNext}
              disabled={
                (currentStep === 'org-profile' && (!orgProfile.name || !orgProfile.industry || selectedDataTypes.length === 0)) ||
                (currentStep === 'prerequisites' && prerequisites.hasTestGroup && !prerequisites.testGroupName)
              }
              className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium flex items-center hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {currentStep === 'welcome' ? 'Start Wizard' : currentStep === 'architecture' ? 'Generate Plan & Export' : 'Next'}
              <ChevronRight className="w-5 h-5 ml-1" />
            </button>
          )}
          
          {currentStep === 'export' && (
            <button 
              onClick={() => setCurrentStep('welcome')}
              className="px-6 py-2 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors shadow-sm"
            >
              Start Over
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
