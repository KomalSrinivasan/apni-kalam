// Answer boxes found by local geometry on each blank form (pre-event spike, not in this repo).
// box = [x0, y0, x1, y1] as fractions of the page. Questions per language live in questions.json.
export type FieldKind = "name" | "text" | "number" | "date" | "mobile" | "pan" | "pin" | "ifsc" | "aadhaar" | "account" | "gender" | "derived";
// derived: written by code from another field, never asked (amount in words from Amount).
export type FormField = { key: string; kind: FieldKind; box: [number, number, number, number] };

export const forms = {
  sbi_aof: {
    title: "SBI account opening form",
    image: "/forms/sbi_aof.png",
    fields: [
  {
    "key": "Name",
    "kind": "name",
    "box": [
      0.1225,
      0.2668,
      0.9517,
      0.2799
    ]
  },
  {
    "key": "Date of Birth",
    "kind": "date",
    "box": [
      0.1225,
      0.3312,
      0.2909,
      0.3449
    ]
  },
  {
    "key": "No. of Dependents",
    "kind": "number",
    "box": [
      0.1434,
      0.419,
      0.1837,
      0.4327
    ]
  },
  {
    "key": "Country Name",
    "kind": "text",
    "box": [
      0.4271,
      0.4806,
      0.639,
      0.4937
    ]
  },
  {
    "key": "Citizenship",
    "kind": "text",
    "box": [
      0.722,
      0.4806,
      0.9517,
      0.4937
    ]
  },
  {
    "key": "Organization's Name",
    "kind": "text",
    "box": [
      0.1773,
      0.6197,
      0.5173,
      0.6334
    ]
  },
  {
    "key": "Designation/Profession",
    "kind": "text",
    "box": [
      0.6793,
      0.6203,
      0.9517,
      0.6334
    ]
  },
  {
    "key": "Annual Income Rs.",
    "kind": "number",
    "box": [
      0.1773,
      0.6631,
      0.5173,
      0.6762
    ]
  },
  {
    "key": "PAN",
    "kind": "pan",
    "box": [
      0.0862,
      0.8729,
      0.2981,
      0.8865
    ]
  },
  {
    "key": "Mobile No.",
    "kind": "mobile",
    "box": [
      0.0919,
      0.9133,
      0.1531,
      0.9265
    ]
  },
  {
    "key": "Date",
    "kind": "date",
    "box": [
      0.7478,
      0.1072,
      0.9162,
      0.1209
    ]
  }
] as FormField[],
  },
  bob_rtgs: {
    title: "Bank of Baroda RTGS / NEFT slip",
    image: "/forms/bob_rtgs.png",
    fields: [
  {
    "key": "Branch",
    "kind": "text",
    "box": [
      0.3224,
      0.131,
      0.4418,
      0.1545
    ]
  },
  {
    "key": "Date",
    "kind": "date",
    "box": [
      0.0739,
      0.1686,
      0.2248,
      0.1922
    ]
  },
  {
    "key": "Sender's a/c no of base branch",
    "kind": "account",
    "box": [
      0.4473,
      0.2525,
      0.9158,
      0.2698
    ]
  },
  {
    "key": "Name of a/c holder (sender)",
    "kind": "name",
    "box": [
      0.4321,
      0.2722,
      0.9158,
      0.2894
    ]
  },
  {
    "key": "Favouring/beneficiary (Name)",
    "kind": "name",
    "box": [
      0.4461,
      0.3114,
      0.9158,
      0.3475
    ]
  },
  {
    "key": "Receiving Bank Name:",
    "kind": "text",
    "box": [
      0.4061,
      0.3498,
      0.9158,
      0.3671
    ]
  },
  {
    "key": "Receiving Branch IFS Code:",
    "kind": "ifsc",
    "box": [
      0.4364,
      0.389,
      0.9158,
      0.411
    ]
  },
  {
    "key": "Beneficiary a/c no:",
    "kind": "account",
    "box": [
      0.4115,
      0.4133,
      0.9091,
      0.4416
    ]
  },
  {
    "key": "Amount",
    "kind": "number",
    "box": [
      0.3267,
      0.5004,
      0.9158,
      0.5271
    ]
  },
  {
    "key": "Total amount in words",
    "kind": "derived",
    "box": [
      0.4061,
      0.5882,
      0.9158,
      0.6157
    ]
  },
  {
    "key": "Tel/Mob No.",
    "kind": "mobile",
    "box": [
      0.1133,
      0.72,
      0.2267,
      0.7435
    ]
  },
  {
    "key": "PAN",
    "kind": "pan",
    "box": [
      0.0745,
      0.7388,
      0.2255,
      0.7624
    ]
  }
] as FormField[],
  },
  aiims_dharamshala: {
    title: "AIIMS dharamshala (patient attendant stay) form",
    image: "/forms/aiims_dharamshala.png",
    fields: [
  {
    "key": "Date",
    "kind": "date",
    "box": [
      0.805,
      0.1784,
      0.942,
      0.1904
    ]
  },
  {
    "key": "Name of applicant",
    "kind": "name",
    "box": [
      0.216,
      0.1956,
      0.5737,
      0.2109
    ]
  },
  {
    "key": "Age",
    "kind": "number",
    "box": [
      0.6205,
      0.1944,
      0.6894,
      0.2092
    ]
  },
  {
    "key": "Sex",
    "kind": "gender",
    "box": [
      0.6974,
      0.1944,
      0.7663,
      0.2092
    ]
  },
  {
    "key": "Name of the patient",
    "kind": "name",
    "box": [
      0.224,
      0.2218,
      0.942,
      0.2372
    ]
  },
  {
    "key": "Age#2",
    "kind": "number",
    "box": [
      0.6205,
      0.2161,
      0.6894,
      0.2309
    ]
  },
  {
    "key": "Sex#2",
    "kind": "gender",
    "box": [
      0.6974,
      0.2161,
      0.7663,
      0.2309
    ]
  },
  {
    "key": "Relationship with the patient",
    "kind": "text",
    "box": [
      0.2853,
      0.2474,
      0.942,
      0.2623
    ]
  },
  {
    "key": "Diagnosis",
    "kind": "text",
    "box": [
      0.1507,
      0.2657,
      0.942,
      0.2811
    ]
  },
  {
    "key": "Date of admission",
    "kind": "date",
    "box": [
      0.531,
      0.297,
      0.5701,
      0.3141
    ]
  },
  {
    "key": "Address",
    "kind": "text",
    "box": [
      0.1386,
      0.3398,
      0.942,
      0.3546
    ]
  },
  {
    "key": "Contact No",
    "kind": "mobile",
    "box": [
      0.1604,
      0.3603,
      0.473,
      0.3757
    ]
  },
  {
    "key": "ID Proof No",
    "kind": "text",
    "box": [
      0.5761,
      0.3603,
      0.942,
      0.3757
    ]
  }
] as FormField[],
  },
} as const;

export type FormId = keyof typeof forms;
