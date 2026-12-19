
import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import api from './api';

// Type definitions
type DietType = 'plant' | 'mixed' | 'highMeat';

type NumericField =
  | 'electricityKwh'
  | 'renewablePercent'
  | 'lpgCylinders'
  | 'carKm'
  | 'bikeKm'
  | 'busKm'
  | 'trainKm'
  | 'domesticFlights'
  | 'internationalFlights'
  | 'meatMeals'
  | 'wasteKg'
  | 'recyclingPercent'
  | 'clothingItems';

interface FootprintForm {
  electricityKwh: number | string;
  renewablePercent: number | string;
  lpgCylinders: number | string;
  carKm: number | string;
  bikeKm: number | string;
  busKm: number | string;
  trainKm: number | string;
  domesticFlights: number | string;
  internationalFlights: number | string;
  diet: DietType;
  meatMeals: number | string;
  wasteKg: number | string;
  recyclingPercent: number | string;
  clothingItems: number | string;
}

interface FootprintResult {
  totalKg: number;
  transportKg: number;
  electricityKg: number;
  otherKg: number;
  breakdown: Record<string, number>;
  largestCategory: string;
  suggestions: string[];
  note: string;
}

interface FootprintLog {
  id: number;
  log_date: string;
  transport_kg: number;
  electricity_kg: number;
  other_kg: number;
  total_kg: number;
}

interface PageHeadProps {
  eyebrow: string;
  title: string;
  desc: string;
}

const money = (n: number | string | null | undefined) =>
  Number(n || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  });

function PageHead({ eyebrow, title, desc }: PageHeadProps) {
  return (
    <div className="page-head">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
    </div>
  );
}

function Footprint() {
  const [form, setForm] = useState<FootprintForm>({
    electricityKwh: 120,
    renewablePercent: 0,
    lpgCylinders: 1,
    carKm: 0,
    bikeKm: 0,
    busKm: 20,
    trainKm: 0,
    domesticFlights: 0,
    internationalFlights: 0,
    diet: 'mixed',
    meatMeals: 4,
    wasteKg: 3,
    recyclingPercent: 25,
    clothingItems: 2
  });

  const [result, setResult] = useState<FootprintResult | null>(null);
  const [error, setError] = useState('');
  const [date, setDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [logs, setLogs] = useState<FootprintLog[]>([]);

  function update<K extends keyof FootprintForm>(
    key: K,
    value: FootprintForm[K]
  ) {
    setForm(old => ({ ...old, [key]: value }));
  }

  function number(
    key: NumericField,
    label: string,
    min = 0,
    max = 100000,
    step = 1
  ) {
    return (
      <>
        <label>{label}</label>
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={form[key]}
          onChange={e => update(key, e.target.value)}
          required
        />
      </>
    );
  }

  async function calculate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    try {
      const r = await api.post<FootprintResult>(
        '/footprint/calculate',
        form
      );
      setResult(r.data);
    } catch (e: any) {
      setError(
        e.response?.data?.message || 'Calculation failed'
      );
    }
  }

  async function load() {
    const r = await api.get<FootprintLog[]>('/footprint/logs');
    setLogs(r.data);
  }

  async function save() {
    if (!result) return;

    try {
      await api.post('/footprint/log', {
        logDate: date,
        transportKg: result.transportKg,
        electricityKg: result.electricityKg,
        otherKg: result.otherKg,
        categoryBreakdown: result.breakdown
      });

      setError('Saved successfully.');
      await load();
    } catch (e: any) {
      setError(
        e.response?.data?.message || 'Could not save entry'
      );
    }
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <>
      <PageHead
        eyebrow="PERSONAL CARBON PASSPORT"
        title="Calculate your footprint"
        desc="Add your monthly household habits to estimate category-wise carbon emissions."
      />

      <div className="content-grid footprint-layout">
        <form
          className="panel form-panel footprint-form"
          onSubmit={calculate}
        >
          <h3>Monthly activity inputs</h3>
          <p className="muted">
            Enter your average monthly usage. For travel and flights,
            use the monthly distance or yearly flight count as labelled.
          </p>

          <div className="input-section">
            <h4>⚡ Electricity & energy</h4>
            {number('electricityKwh', 'Monthly electricity use (kWh)', 0, 100000, 0.1)}
            {number('renewablePercent', 'Share from renewable electricity (%)', 0, 100, 1)}
          </div>

          <div className="input-section">
            <h4>🔥 Cooking fuel</h4>
            {number('lpgCylinders', 'LPG cylinders used per month', 0, 30, 0.1)}
          </div>

          <div className="input-section">
            <h4>🚗 Personal transport</h4>
            {number('carKm', 'Car distance per month (km)', 0, 10000, 1)}
            {number('bikeKm', 'Motorcycle/scooter distance per month (km)', 0, 10000, 1)}
          </div>

          <div className="input-section">
            <h4>🚌 Public transport</h4>
            {number('busKm', 'Bus distance per month (km)', 0, 10000, 1)}
            {number('trainKm', 'Train/metro distance per month (km)', 0, 10000, 1)}
          </div>

          <div className="input-section">
            <h4>✈️ Air travel</h4>
            {number('domesticFlights', 'Domestic flight segments per year', 0, 100, 1)}
            {number('internationalFlights', 'International flight segments per year', 0, 100, 1)}
          </div>

          <div className="input-section">
            <h4>🥗 Food habits</h4>
            <label>Diet pattern</label>
            <select
              value={form.diet}
              onChange={e => update('diet', e.target.value as DietType)}
            >
              <option value="plant">Mostly plant-based</option>
              <option value="mixed">Mixed diet</option>
              <option value="highMeat">Meat-heavy diet</option>
            </select>
            {number('meatMeals', 'Meat-based meals per week', 0, 21, 1)}
          </div>

          <div className="input-section">
            <h4>♻️ Waste & recycling</h4>
            {number('wasteKg', 'Household waste generated per week (kg)', 0, 500, 0.1)}
            {number('recyclingPercent', 'Share of waste recycled/composted (%)', 0, 100, 1)}
          </div>

          <div className="input-section">
            <h4>🛍️ Shopping</h4>
            {number('clothingItems', 'New clothing items purchased per month', 0, 100, 1)}
          </div>

          <button id="calculate-btn" className="btn btn-primary full">
            Calculate my footprint
          </button>

          <small className="muted">
            Illustrative educational factors only; the result is not an official carbon audit.
          </small>
        </form>

        <section className="panel result-panel">
          <span className="eyebrow">YOUR MONTHLY ESTIMATE</span>

          {result ? (
            <>
              <div className="result-number">
                {money(result.totalKg)} <small>kg CO₂e</small>
              </div>

              <div className="breakdown">
                {Object.entries(result.breakdown).map(([key, val]) => (
                  <div key={key}>
                    <span>{key}</span>
                    <b>{money(val)} kg</b>
                  </div>
                ))}
              </div>

              <div className="largest-category">
                <b>Largest contributor:</b> {result.largestCategory}
              </div>

              <h4>Suggestions</h4>
              {result.suggestions.map((x, i) => (
                <p className="tip-row" key={i}>
                  <CheckCircle2 size={16} />
                  {x}
                </p>
              ))}

              <label>Save this monthly entry</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
              />

              <button
                id="save-log-btn"
                type="button"
                className="btn btn-primary full"
                onClick={save}
              >
                Save entry
              </button>

              <p className="tiny-note">{result.note}</p>
            </>
          ) : (
            <div className="empty">
              <span>🌍</span>
              <b>Your estimate appears here</b>
              <p>Complete the activity fields and calculate.</p>
            </div>
          )}

          {error && <p className="feedback">{error}</p>}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h3>My carbon diary</h3>
          <span className="source-tag">{logs.length} ENTRIES</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Transport</th>
                <th>Electricity</th>
                <th>Other categories</th>
                <th>Total</th>
              </tr>
            </thead>

            <tbody>
              {logs.map(l => (
                <tr key={l.id}>
                  <td>{l.log_date}</td>
                  <td>{money(l.transport_kg)} kg</td>
                  <td>{money(l.electricity_kg)} kg</td>
                  <td>{money(l.other_kg)} kg</td>
                  <td><b>{money(l.total_kg)} kg</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default Footprint;
