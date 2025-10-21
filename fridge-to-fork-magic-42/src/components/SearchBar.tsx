import { Search, Camera } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface SearchBarProps {
  onSearch?: (query: string) => void;
  onPhotoUpload?: () => void;
}

export const SearchBar = ({ onSearch, onPhotoUpload }: SearchBarProps) => {
  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search recipes, ingredients, or cuisines..."
            className="pl-10 h-12 bg-card border-border text-base"
            onChange={(e) => onSearch?.(e.target.value)}
          />
        </div>
        <Button
          variant="cta"
          size="lg"
          className="gap-2 px-6"
          onClick={onSearch ? () => {} : undefined}
        >
          <Search className="w-5 h-5" />
          <span className="hidden sm:inline">Search</span>
        </Button>
      </div>
    </div>
  );
};
