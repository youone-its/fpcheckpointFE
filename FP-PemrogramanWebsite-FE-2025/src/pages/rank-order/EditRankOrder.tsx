import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/api/axios';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Typography } from '@/components/ui/typography';
import Dropzone from '@/components/ui/dropzone';
import Navbar from '@/components/ui/layout/Navbar';
import { ArrowLeft, Plus, Trash2, GripVertical, X } from 'lucide-react';

interface RankOrderItem {
  id: string;
  content: string;
  imageUrl?: string;
  imageFile?: File | null;
  correctOrder: number;
}

interface GameData {
  title: string;
  description?: string;
  items: RankOrderItem[];
  timeLimit?: number;
  showImages?: boolean;
}

function EditRankOrder() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [existingThumbnail, setExistingThumbnail] = useState<string>('');
  const [gameData, setGameData] = useState<GameData>({
    title: '',
    description: '',
    items: [],
    timeLimit: undefined,
    showImages: false,
  });

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000';

  useEffect(() => {
    loadGame();
  }, [id]);

  const loadGame = async () => {
    try {
      setLoading(true);
      const response = await api.get(`api/game/game-type/rank-order/${id}`);
      const data = response.data.data;

      // Get game info including thumbnail/api/game/game-type/rank-order/${id}/play
      const gameResponse = await api.get(`/api/game/game-type/rank-order/${id}/play`);
      const gameInfo = gameResponse.data.data;
      setExistingThumbnail(gameInfo.thumbnail_image || '');

      setGameData({
        title: data.title,
        description: data.description || '',
        items: data.items.sort((a: RankOrderItem, b: RankOrderItem) => 
          a.correctOrder - b.correctOrder
        ),
        timeLimit: data.timeLimit,
        showImages: data.showImages || false,
      });
    } catch (error: any) {
      console.error('Failed to load game:', error);
      toast.error(error?.response?.data?.message || 'Failed to load game');
      navigate('/my-projects');
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = () => {
    const newItem: RankOrderItem = {
      id: `item-${Date.now()}`,
      content: '',
      correctOrder: gameData.items.length + 1,
    };
    setGameData({
      ...gameData,
      items: [...gameData.items, newItem],
    });
  };

  const handleRemoveItem = (itemId: string) => {
    const updatedItems = gameData.items
      .filter(item => item.id !== itemId)
      .map((item, index) => ({
        ...item,
        correctOrder: index + 1,
      }));
    
    setGameData({
      ...gameData,
      items: updatedItems,
    });
  };

  const handleItemChange = (itemId: string, field: keyof RankOrderItem, value: string | File | null) => {
    setGameData({
      ...gameData,
      items: gameData.items.map(item =>
        item.id === itemId ? { ...item, [field]: value } : item
      ),
    });
  };

  const removeItemImage = (itemId: string) => {
    setGameData({
      ...gameData,
      items: gameData.items.map(item =>
        item.id === itemId ? { ...item, imageUrl: '', imageFile: null } : item
      ),
    });
  };

  const moveItem = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === gameData.items.length - 1) return;

    const newItems = [...gameData.items];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newItems[index], newItems[targetIndex]] = [newItems[targetIndex], newItems[index]];

    // Update correctOrder based on new positions
    const reorderedItems = newItems.map((item, idx) => ({
      ...item,
      correctOrder: idx + 1,
    }));

    setGameData({
      ...gameData,
      items: reorderedItems,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!gameData.title.trim()) {
      toast.error('Please enter a game title');
      return;
    }

    if (gameData.items.length < 2) {
      toast.error('Please add at least 2 items');
      return;
    }

    const hasEmptyContent = gameData.items.some(item => !item.content.trim());
    if (hasEmptyContent) {
      toast.error('All items must have content');
      return;
    }

    try {
      setSubmitting(true);

      // Prepare FormData for file upload
      const formData = new FormData();
      formData.append('title', gameData.title);
      formData.append('description', gameData.description || '');

      // Add thumbnail if new one is uploaded
      if (thumbnail) {
        formData.append('thumbnail', thumbnail);
      }

      // Prepare items data
      const itemsData = gameData.items.map((item) => ({
        id: item.id,
        content: item.content,
        correctOrder: item.correctOrder,
        imageUrl: item.imageUrl || '',
        hasImage: !!(item.imageFile || item.imageUrl)
      }));

      formData.append('items', JSON.stringify(itemsData));

      // Add item images (only new uploads)
      gameData.items.forEach((item, index) => {
        if (item.imageFile) {
          formData.append(`itemImage_${index}`, item.imageFile);
        }
      });

      if (gameData.timeLimit) {
        formData.append('timeLimit', gameData.timeLimit.toString());
      }

      console.log('=== Updating game with FormData ===');
      for (let [key, value] of formData.entries()) {
        if (value instanceof File) {
          console.log(`${key}: [File] ${value.name}`);
        } else {
          console.log(`${key}:`, value);
        }
      }

      // Update game via API
      await api.put(`/api/game/game-type/rank-order/${id}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      toast.success('Game updated successfully!');
      navigate('/my-projects');
    } catch (error: any) {
      console.error('Failed to update game:', error);
      toast.error(error?.response?.data?.message || 'Failed to update game');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Typography variant="h3">Loading...</Typography>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen">
      <Navbar />
      
      <main className="max-w-4xl mx-auto py-8 px-6">
        <div className="mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate('/my-projects')}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to My Projects
          </Button>
          
          <Typography variant="h2">Edit Rank Order Game</Typography>
          <Typography variant="muted">
            Update your rank order game
          </Typography>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Game Title */}
          <div className="bg-white rounded-lg p-6 shadow">
            <label className="block mb-2 font-semibold">
              Game Title <span className="text-red-500">*</span>
            </label>
            <Input
              value={gameData.title}
              onChange={(e) => setGameData({ ...gameData, title: e.target.value })}
              placeholder="Enter game title"
              required
            />
          </div>

          {/* Description */}
          <div className="bg-white rounded-lg p-6 shadow">
            <label className="block mb-2 font-semibold">Description</label>
            <textarea
              value={gameData.description}
              onChange={(e) => setGameData({ ...gameData, description: e.target.value })}
              placeholder="Enter game description (optional)"
              className="w-full px-4 py-2 border rounded-lg bg-[#F3F3F5]"
              rows={4}
              maxLength={500}
            />
          </div>

          {/* Thumbnail */}
          <div className="bg-white rounded-lg p-6 shadow">
            <Label>Thumbnail Image</Label>
            {existingThumbnail && !thumbnail && (
              <div className="mt-2 mb-4">
                <p className="text-sm text-gray-600 mb-2">Current thumbnail:</p>
                <img 
                  src={`${apiUrl}/${existingThumbnail}`}
                  alt="Current thumbnail"
                  className="w-32 h-32 object-cover rounded border"
                />
              </div>
            )}
            <Dropzone
              label={thumbnail ? "Replace Thumbnail" : "Upload New Thumbnail"}
              allowedTypes={["image/png", "image/jpeg"]}
              maxSize={2 * 1024 * 1024}
              onChange={(file) => setThumbnail(file)}
            />
            {thumbnail && (
              <p className="text-sm text-green-600 mt-2">
                ✓ New thumbnail selected: {thumbnail.name}
              </p>
            )}
          </div>

          {/* Items */}
          <div className="bg-white rounded-lg p-6 shadow">
            <div className="flex justify-between items-center mb-4">
              <Typography variant="h4">
                Items (Order: 1 = First, {gameData.items.length} = Last)
              </Typography>
              <Button
                type="button"
                onClick={handleAddItem}
                variant="outline"
                size="sm"
                disabled={gameData.items.length >= 10}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Item
              </Button>
            </div>

            <div className="space-y-4">
              {gameData.items.map((item, index) => (
                <div
                  key={item.id}
                  className="p-4 border rounded-lg bg-slate-50 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    {/* Move buttons */}
                    <div className="flex flex-col gap-1 pt-2">
                      <button
                        type="button"
                        onClick={() => moveItem(index, 'up')}
                        disabled={index === 0}
                        className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
                      >
                        ▲
                      </button>
                      <GripVertical className="w-4 h-4 text-gray-400" />
                      <button
                        type="button"
                        onClick={() => moveItem(index, 'down')}
                        disabled={index === gameData.items.length - 1}
                        className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
                      >
                        ▼
                      </button>
                    </div>

                    {/* Order number */}
                    <div className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full font-bold text-sm mt-2">
                      {index + 1}
                    </div>

                    {/* Content input */}
                    <div className="flex-1">
                      <Label>Content <span className="text-red-500">*</span></Label>
                      <Input
                        value={item.content}
                        onChange={(e) => handleItemChange(item.id, 'content', e.target.value)}
                        placeholder="Item content"
                        required
                        className="mt-1"
                      />
                    </div>

                    {/* Delete button */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveItem(item.id)}
                      disabled={gameData.items.length <= 2}
                      className="text-red-500 hover:text-red-700 mt-6"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* Item Image */}
                  <div className="ml-12">
                    {/* Show existing image if available */}
                    {item.imageUrl && !item.imageFile && (
                      <div className="mb-2">
                        <p className="text-sm text-gray-600 mb-1">Current image:</p>
                        <div className="relative inline-block">
                          <img 
                            src={`${apiUrl}/${item.imageUrl}`}
                            alt={item.content}
                            className="w-24 h-24 object-cover rounded border"
                          />
                          <button
                            type="button"
                            onClick={() => removeItemImage(item.id)}
                            className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <Dropzone
                      label={item.imageFile ? "Replace Image" : (item.imageUrl ? "Upload New Image" : "Item Image (optional)")}
                      allowedTypes={["image/png", "image/jpeg"]}
                      maxSize={2 * 1024 * 1024}
                      onChange={(file) => handleItemChange(item.id, 'imageFile', file)}
                    />
                    {item.imageFile && (
                      <p className="text-sm text-green-600 mt-1">
                        ✓ New image selected: {item.imageFile.name}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {gameData.items.length < 2 && (
              <p className="text-sm text-red-500 mt-2">
                You need at least 2 items
              </p>
            )}
          </div>

          {/* Time Limit */}
          <div className="bg-white rounded-lg p-6 shadow">
            <label className="block mb-2 font-semibold">
              Time Limit (seconds, optional)
            </label>
            <Input
              type="number"
              min="10"
              value={gameData.timeLimit || ''}
              onChange={(e) => setGameData({
                ...gameData,
                timeLimit: e.target.value ? parseInt(e.target.value) : undefined
              })}
              placeholder="No time limit"
            />
          </div>

          {/* Submit Button */}
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/my-projects')}
              className="flex-1"
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={submitting}
            >
              {submitting ? 'Updating...' : 'Update Game'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default EditRankOrder;