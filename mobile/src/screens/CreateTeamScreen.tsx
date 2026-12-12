import React, { useState } from 'react';
import { Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, InputField, ScreenContainer } from '../components/UI';
import { teamApi } from '../services/endpoints';
import { extractApiError } from '../utils/formatters';
import { isNonEmpty } from '../utils/validators';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateTeam'>;

export const CreateTeamScreen: React.FC<Props> = ({ navigation }) => {
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [city, setCity] = useState('');
  const [homeGround, setHomeGround] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!isNonEmpty(name) || !isNonEmpty(shortName) || !isNonEmpty(city)) {
      setError('Team name, short name, and city are required');
      return;
    }
    setLoading(true);
    try {
      const team = await teamApi.create({
        name: name.trim(),
        shortName: shortName.trim().toUpperCase(),
        city: city.trim(),
        homeGround: homeGround.trim() || undefined,
        logoUrl: logoUrl.trim() || undefined,
      });
      Alert.alert('Team Created', `${team.name} is ready. Now add players to your squad.`);
      navigation.replace('TeamDetails', { teamId: team.id });
    } catch (err) {
      setError(extractApiError(err, 'Failed to create team'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <Card>
        {error ? <ErrorBanner message={error} /> : null}
        <InputField label="Team Name" value={name} onChangeText={setName} placeholder="Chennai Kings" />
        <InputField
          label="Short Name (max 12 chars)"
          value={shortName}
          onChangeText={setShortName}
          autoCapitalize="characters"
          maxLength={12}
          placeholder="CSK"
        />
        <InputField label="City" value={city} onChangeText={setCity} placeholder="Chennai" />
        <InputField label="Home Ground" value={homeGround} onChangeText={setHomeGround} placeholder="Chepauk Stadium" />
        <InputField label="Logo URL (optional)" value={logoUrl} onChangeText={setLogoUrl} autoCapitalize="none" />
        <Button title="Create Team" onPress={handleSubmit} loading={loading} variant="success" />
      </Card>
    </ScreenContainer>
  );
};
