import { ToggleButtonGroup, ToggleButton } from "@mui/material";
import { LEVELS } from "../../core/computer";
import "./Toggle.css";

export default function FourWayToggle({ labels, option, setOption }) {
  const handleChange = (event, newValue) => {
    if (newValue === null) return;

    setOption(newValue);
  };
  return (
    <div className="multi-toggle">
      <ToggleButtonGroup color="primary" value={option} exclusive onChange={handleChange}>
        {[0, 1, 2, 3].map((level) => (
          <ToggleButton value={LEVELS[level]}>{labels[level]}</ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}
