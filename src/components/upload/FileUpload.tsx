import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import Papa from 'papaparse';
import { Upload, FileText, AlertCircle, CheckCircle2, Database } from 'lucide-react';
import type { Transaction } from '../../types';
import { parseTransactions } from '../../utils/dataParser';
import testData from '../../data/testTransactions.json';

interface FileUploadProps {
  onDataLoaded: (data: Transaction[]) => void;
}

export function FileUpload({ onDataLoaded }: FileUploadProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const loadSampleData = () => {
    setLoading(true);
    setError(null);
    setFileName('testTransactions.json');

    // Small timeout so the UI shows the loading state
    setTimeout(() => {
      const parsed = parseTransactions(testData as Record<string, unknown>[]);
      onDataLoaded(parsed);
    }, 300);
  };

  const processFile = useCallback(
    (file: File) => {
      setLoading(true);
      setError(null);
      setFileName(file.name);

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;

          if (file.name.endsWith('.json')) {
            const json = JSON.parse(text);
            const data = Array.isArray(json) ? json : json.transactions || json.data || [];
            const parsed = parseTransactions(data);
            if (parsed.length === 0) {
              setError('No valid transactions found in the JSON file.');
              setLoading(false);
              return;
            }
            onDataLoaded(parsed);
          } else {
            Papa.parse(text, {
              header: true,
              skipEmptyLines: true,
              complete: (results) => {
                if (results.errors.length > 0 && results.data.length === 0) {
                  setError(`CSV parsing error: ${results.errors[0].message}`);
                  setLoading(false);
                  return;
                }
                const parsed = parseTransactions(results.data as Record<string, unknown>[]);
                if (parsed.length === 0) {
                  setError('No valid transactions found. Check that your CSV has the required columns.');
                  setLoading(false);
                  return;
                }
                onDataLoaded(parsed);
              },
              error: (err: Error) => {
                setError(`CSV parsing failed: ${err.message}`);
                setLoading(false);
              },
            });
          }
        } catch (err) {
          setError(`Failed to parse file: ${(err as Error).message}`);
          setLoading(false);
        }
      };
      reader.readAsText(file);
    },
    [onDataLoaded]
  );

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        processFile(acceptedFiles[0]);
      }
    },
    [processFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/json': ['.json'],
    },
    maxFiles: 1,
  });

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-60px)]">
      <div className="max-w-xl w-full mx-auto p-8">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Upload Transaction Data</h2>
          <p className="text-slate-500">
            Upload a CSV or JSON file with transaction data to start analyzing fraud patterns.
          </p>
        </div>

        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all ${
            isDragActive
              ? 'border-primary-400 bg-primary-50'
              : 'border-slate-300 hover:border-primary-300 hover:bg-slate-50'
          }`}
        >
          <input {...getInputProps()} />
          {loading ? (
            <div className="flex flex-col items-center gap-3">
              <div className="animate-spin h-10 w-10 border-4 border-primary-200 border-t-primary-600 rounded-full" />
              <p className="text-slate-600">Processing {fileName}...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Upload size={40} className="text-slate-400" />
              <p className="text-slate-600 font-medium">
                {isDragActive ? 'Drop the file here...' : 'Drag & drop a file here, or click to browse'}
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <FileText size={14} />
                <span>Supports CSV and JSON formats</span>
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-slate-50 px-4 text-slate-400">or</span>
          </div>
        </div>

        {/* Load Sample Data button */}
        <button
          onClick={loadSampleData}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 px-6 py-3.5 bg-slate-900 text-white rounded-xl
                     hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed
                     shadow-sm hover:shadow-md"
        >
          <Database size={20} />
          <div className="text-left">
            <p className="font-semibold text-sm">Load Sample Data</p>
            <p className="text-xs text-slate-400">460 transactions with 3 hidden fraud patterns</p>
          </div>
        </button>

        {error && (
          <div className="mt-4 p-4 bg-danger-50 border border-danger-100 rounded-lg flex items-start gap-3">
            <AlertCircle size={20} className="text-danger-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-danger-700">Upload Error</p>
              <p className="text-sm text-danger-600">{error}</p>
            </div>
          </div>
        )}

        <div className="mt-6 p-4 bg-slate-100 rounded-lg">
          <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
            <CheckCircle2 size={16} className="text-success-500" />
            Required Fields
          </h3>
          <div className="grid grid-cols-2 gap-1 text-xs text-slate-500">
            <span>id</span>
            <span>timestamp</span>
            <span>cardFingerprint</span>
            <span>bin</span>
            <span>lastFour</span>
            <span>amount</span>
            <span>currency</span>
            <span>status</span>
            <span>email</span>
            <span>ipAddress</span>
            <span>deviceFingerprint</span>
            <span>shippingCountry</span>
            <span>cardIssuingCountry</span>
            <span>transactionCountry</span>
          </div>
        </div>
      </div>
    </div>
  );
}
