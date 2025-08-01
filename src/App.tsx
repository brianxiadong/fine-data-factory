import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Navigation from "@/components/Navigation";
import Home from "@/pages/Home";
import FileImport from "@/pages/FileImport";
import DataGeneration from "@/pages/DataGeneration";
import DataManagement from "@/pages/DataManagement";
import DataExport from "@/pages/DataExport";

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Navigation />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/import" element={<FileImport />} />
          <Route path="/generation" element={<DataGeneration />} />
          <Route path="/management" element={<DataManagement />} />
          <Route path="/export" element={<DataExport />} />
        </Routes>
      </div>
    </Router>
  );
}
