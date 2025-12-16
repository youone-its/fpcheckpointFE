import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/api/axios';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Typography } from "@/components/ui/typography";
import Dropzone from "@/components/ui/dropzone";
import { ArrowLeft, Plus, X, SaveIcon, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

interface RankOrderItem {
  id: string;
  content: string;
  imageUrl?: string;
  imageFile?: File | null;
  correctOrder: number;
}

function CreateRankOrder() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [items, setItems] = useState<RankOrderItem[]>([
    { id: '1', content: '', correctOrder: 1 },
    { id: '2', content: '', correctOrder: 2 },
  ]);

  const addItem = () => {
    const newId = String(items.length + 1);
    setItems([...items, { id: newId, content: '', correctOrder: items.length + 1 }]);
  };

  const removeItem = (id: string) => {
    if (items.length <= 2) return;
    const newItems = items.filter(item => item.id !== id);
    newItems.forEach((item, index) => {
      item.correctOrder = index + 1;
    });
    setItems(newItems);
  };

  const updateItem = (id: string, field: keyof RankOrderItem, value: string | File | null) => {
    setItems(items.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    ));
  };

  const handleSave = () => {
    (async () => {
      try {
        // Validasi
        if (!thumbnail) {
          toast.error('Thumbnail image is required');
          return;
        }

        if (!title) {
          toast.error('Game title is required');
          return;
        }

        if (items.some(item => !item.content)) {
          toast.error('All items must have content');
          return;
        }

        // Prepare FormData for file upload
        const formData = new FormData();
        
        // Match backend expected field names
        formData.append('title', title);
        formData.append('description', description);
        
        // Backend expects 'thumbnail' field name
        formData.append('thumbnail', thumbnail);

        // Prepare items data
        const itemsData = items.map((item, index) => ({
          id: item.id,
          content: item.content,
          correctOrder: item.correctOrder,
          hasImage: !!item.imageFile
        }));

        formData.append('items', JSON.stringify(itemsData));

        // Add item images
        items.forEach((item, index) => {
          if (item.imageFile) {
            formData.append(`itemImage_${index}`, item.imageFile);
          }
        });

        // Debug logging
        console.log('=== FormData Debug (Sending to Backend) ===');
        console.log('Title:', title);
        console.log('Description:', description);
        console.log('Thumbnail file:', thumbnail?.name);
        console.log('Items count:', items.length);
        
        for (let [key, value] of formData.entries()) {
          if (value instanceof File) {
            console.log(`${key}: [File] ${value.name} (${value.size} bytes)`);
          } else {
            console.log(`${key}:`, value);
          }
        }

        const apiUrl = '/api/game/game-type/rank-order/create';
        console.log('Sending POST to:', apiUrl);

        const response = await api.post(apiUrl, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        console.log('=== Backend Response ===');
        console.log('Success:', response?.data?.success);
        console.log('Full response:', response?.data);

        if (response?.data?.success) {
          toast.success('Game saved successfully!');
          navigate('/my-projects');
        } else {
          const msg = response?.data?.message || 'Failed to save game';
          toast.error(msg);
        }
      } catch (err: any) {
        const message =
          err?.response?.data?.message || err?.message || 'Failed to save game';
        toast.error(message);
        console.error('=== Create Rank Order Error ===');
        console.error('Error:', err);
        console.error('Response:', err?.response?.data);
        console.error('Status:', err?.response?.status);
      }
    })();
  };

  return (
    <div className="w-full bg-slate-50 min-h-screen flex flex-col">
      {/* Header */}
      <div className="bg-white h-fit w-full flex justify-between items-center px-8 py-4">
        <Button
          size="sm"
          variant="ghost"
          className="hidden md:flex"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft /> Back
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="block md:hidden"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft />
        </Button>
      </div>

      {/* Main Content */}
      <div className="w-full h-full p-8 justify-center items-center flex flex-col">
        <div className="max-w-3xl w-full space-y-6">
          
          {/* Title Section */}
          <div>
            <Typography variant="h3">Create Rank Order Game</Typography>
            <Typography variant="p" className="mt-2">
              Build your rank order game by adding items in correct sequence
            </Typography>
          </div>

          {/* Game Info Section */}
          <div className="bg-white w-full h-full p-6 space-y-6 rounded-xl border">
            <div>
              <Label>
                Game Title <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="e.g., Life Cycle of Plant"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                className="mt-2"
              />
            </div>

            <div>
              <Label>Description</Label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of your rank order game"
                className="w-full px-4 py-2 border rounded-lg mt-2 bg-[#F3F3F5]"
                rows={4}
                maxLength={500}
              />
            </div>

            {/* Thumbnail Upload */}
            <div>
              <Dropzone
                required
                label="Thumbnail Image"
                allowedTypes={["image/png", "image/jpeg"]}
                maxSize={2 * 1024 * 1024}
                onChange={(file) => {
                  console.log('Thumbnail selected:', file?.name);
                  setThumbnail(file);
                }}
              />
              {thumbnail && (
                <p className="text-sm text-green-600 mt-2">
                  ✓ Thumbnail selected: {thumbnail.name}
                </p>
              )}
            </div>
          </div>

          {/* Items Section Header */}
          <div className="flex justify-between items-center">
            <Typography variant="p">
              Items (Correct Order) {`(${items.length})`}
            </Typography>
            <Button 
              variant="outline" 
              onClick={addItem}
              disabled={items.length >= 10}
            >
              <Plus /> Add Item
            </Button>
          </div>

          {/* Items List */}
          {items.map((item, index) => (
            <div
              key={item.id}
              className="bg-white w-full h-full p-6 space-y-4 rounded-xl border"
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-10 h-10 bg-blue-500 text-white rounded-full font-bold">
                    {index + 1}
                  </div>
                  <Typography variant="p">Item {index + 1}</Typography>
                </div>
                <Trash2
                  size={20}
                  className={`${
                    items.length <= 2
                      ? "text-gray-300 cursor-not-allowed"
                      : "text-red-500 cursor-pointer"
                  }`}
                  onClick={() => {
                    if (items.length > 2) removeItem(item.id);
                  }}
                />
              </div>

              <div>
                <Label>
                  Content <span className="text-red-500">*</span>
                </Label>
                <Input
                  placeholder={`Item ${index + 1} content`}
                  value={item.content}
                  onChange={(e) => updateItem(item.id, 'content', e.target.value)}
                  className="mt-2 bg-[#F3F3F5]"
                />
              </div>

              <div>
                <Dropzone
                  label="Item Image (optional)"
                  allowedTypes={["image/png", "image/jpeg"]}
                  maxSize={2 * 1024 * 1024}
                  onChange={(file) => updateItem(item.id, 'imageFile', file)}
                />
              </div>
            </div>
          ))}

          {/* Action Buttons */}
          <div className="flex gap-4 justify-end w-full">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="destructive">
                  <X /> Cancel
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Discard Changes?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to cancel? All unsaved changes will be lost.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep Editing</AlertDialogCancel>
                  <AlertDialogAction onClick={() => navigate(-1)}>
                    Discard
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <Button
              size="sm"
              variant="outline"
              className="bg-black text-white"
              onClick={handleSave}
              disabled={!title || !thumbnail || items.some(item => !item.content)}
            >
              <SaveIcon /> Create Game
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CreateRankOrder;